import { describe, it, expect } from "vitest";
import { BC3 } from "bc3";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const sampleBc3 = readFileSync(
  resolve(__dirname, "fixtures/sample.bc3"),
  "utf-8",
);

describe("BC3 sample file parsing", () => {
  it("should parse without errors in lenient mode", () => {
    const result = BC3.parse(sampleBc3, { mode: "lenient" });

    expect(result.document).toBeDefined();
    expect(result.diagnostics.filter((d) => d.level === "error")).toEqual([]);
  });

  it("should parse without errors in strict mode", () => {
    const result = BC3.parse(sampleBc3, { mode: "strict" });

    expect(result.document).toBeDefined();
  });

  it("should extract document metadata", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    expect(doc.metadata).toBeDefined();
    expect(doc.metadata?.version).toContain("FIEBDC-3");
  });

  it("should build a hierarchy with root nodes", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    expect(doc.roots.length).toBeGreaterThan(0);
  });

  it("should resolve concepts by code", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    const capataz = doc.getConcept("001010");
    expect(capataz).toBeDefined();
    expect(capataz!.concept.summary).toBe("CAPATAZ");
  });

  it("should navigate child nodes", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    const children = doc.getChildNodes("01");
    expect(children).toBeDefined();
    expect(children!.length).toBe(2);
  });

  it("should retrieve decomposition info", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    const info = doc.getDecompositionInfo("01.01", "001010");
    expect(info).toBeDefined();
    expect(info!.factor).toBe(0.5);
  });

  it("should walk the full tree", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    const visited: string[] = [];
    doc.walkTree((node) => {
      visited.push(node.concept.codeNorm);
    });

    expect(visited).toEqual([
      "",
      "01",
      "01.01",
      "001010",
      "001020",
      "001030",
      "01.02",
    ]);
  });

  it("should provide hierarchy summary", () => {
    const result = BC3.parse(sampleBc3);
    const doc = result.document!;

    const summary = doc.getHierarchySummary();
    expect(summary.totalNodes).toBeGreaterThan(0);
    expect(summary.maxDepth).toBeGreaterThanOrEqual(1);
  });
});
