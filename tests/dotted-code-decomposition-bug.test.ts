/**
 * Reproduction of bc3 library v0.7.0 decomposition parsing bug.
 *
 * BUG: When a ~D record's child code contains a dot, the parser confuses
 * the dot with the FIEBDC-3 concept-code hierarchy separator. This causes
 * the subfield boundary detection to break — only the first child is parsed,
 * while subsequent children are either silently dropped or misclassified as
 * percentage codes.
 *
 * The ~D record in question:
 *
 *   ~D|ITEM.A|WORKER.1a\1\0.5\WORKER2b\1\0.3\MAT01\1\1.2\|
 *
 * Per the FIEBDC-3 spec, the `\` character separates subfields within a
 * decomposition field. Each child entry is a triplet: code\factor\performance.
 * So this record defines 3 children:
 *
 *   1. WORKER.1a  factor=1  performance=0.5
 *   2. WORKER2b   factor=1  performance=0.3
 *   3. MAT01      factor=1  performance=1.2
 *
 * ACTUAL RESULT (bc3@0.7.0):
 *   - Only 1 decomposition is created: { childCode: "WORKER.1a", factor: 1, performance: 0.5 }
 *   - "WORKER2b" ends up in percentageCodes of the WORKER.1a decomposition
 *   - "MAT01" is silently dropped entirely
 *
 * The root cause appears to be that the parser interprets the dot in
 * "WORKER.1a" as a hierarchy separator (like "01.01" in chapter codes),
 * which shifts the subfield index and causes the remaining children to
 * be consumed as metadata of the first child rather than as siblings.
 *
 * NOTE: When NO child code contains a dot, parsing works correctly.
 * For example ~D|ITEM.B|WORKER2b\1\0.3\MAT01\1\1.2\| produces 2 children
 * as expected.
 *
 * These tests assert CORRECT behavior. They FAIL on bc3@0.7.0 and should
 * PASS once the bug is fixed.
 */
import { describe, it, expect, assert } from "vitest";
import { BC3 } from "bc3";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const bc3Content = readFileSync(
  resolve(__dirname, "fixtures/dotted-code-decomposition.bc3"),
  "utf-8",
);

describe("bc3 library bug: dotted codes truncate decomposition children", () => {
  it("should parse all 3 children of ITEM.A", () => {
    const result = BC3.parse(bc3Content, { mode: "lenient" });
    assert(result.document);

    const itemA = result.document.getConcept("ITEM.A");
    assert(itemA, "ITEM.A not found");

    const childCodes = itemA.decompositions.map((d) => d.childCode);

    // bc3@0.7.0 returns ["WORKER.1a"] — WORKER2b and MAT01 are lost
    expect(childCodes).toEqual(["WORKER.1a", "WORKER2b", "MAT01"]);
  });

  it("should not misclassify child codes as percentage codes", () => {
    const result = BC3.parse(bc3Content, { mode: "lenient" });
    assert(result.document);

    const itemA = result.document.getConcept("ITEM.A");
    assert(itemA);

    // bc3@0.7.0 puts "WORKER2b" into percentageCodes of the WORKER.1a entry
    for (const decomposition of itemA.decompositions) {
      expect(decomposition.percentageCodes).toEqual([]);
    }
  });

  it("should parse factor and performance for each child", () => {
    const result = BC3.parse(bc3Content, { mode: "lenient" });
    assert(result.document);

    const itemA = result.document.getConcept("ITEM.A");
    assert(itemA);

    const expected = [
      { childCode: "WORKER.1a", factor: 1, performance: 0.5 },
      { childCode: "WORKER2b", factor: 1, performance: 0.3 },
      { childCode: "MAT01", factor: 1, performance: 1.2 },
    ];

    // bc3@0.7.0 only produces 1 decomposition instead of 3
    expect(itemA.decompositions).toHaveLength(3);

    for (const { childCode, factor, performance } of expected) {
      const dec = itemA.decompositions.find((d) => d.childCode === childCode);
      assert(dec, `${childCode} decomposition not found`);
      expect(dec.factor).toBe(factor);
      expect(dec.performance).toBe(performance);
    }
  });
});
