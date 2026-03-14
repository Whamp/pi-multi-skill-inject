import { describe, expect, it } from "vitest";
import { resolveRequestedSkills } from "../../.pi/extensions/multi-skills/lib/resolve-skills.js";

const allSkills = [
  { name: "brainstorming", filePath: "/skills/brainstorming/SKILL.md" },
  { name: "software-engineering", filePath: "/skills/software-engineering/SKILL.md" },
  { name: "writing-plans", filePath: "/skills/writing-plans/SKILL.md" },
  { name: "systematic-debugging", filePath: "/skills/systematic-debugging/SKILL.md" },
];

describe("resolveRequestedSkills", () => {
  it("resolves all known skills in request order", () => {
    const r = resolveRequestedSkills(["writing-plans", "brainstorming"], allSkills);
    expect(r.unknown).toEqual([]);
    expect(r.resolved.map((s) => s.name)).toEqual(["writing-plans", "brainstorming"]);
  });

  it("auto-resolves when exactly one fuzzy match exists", () => {
    const r = resolveRequestedSkills(["brainstorm"], allSkills);
    expect(r.unknown).toEqual([]);
    expect(r.resolved.map((s) => s.name)).toEqual(["brainstorming"]);
  });

  it("auto-resolves unambiguous substring match", () => {
    const r = resolveRequestedSkills(["soft"], allSkills);
    expect(r.unknown).toEqual([]);
    expect(r.resolved.map((s) => s.name)).toEqual(["software-engineering"]);
  });

  it("returns empty suggestions array when no fuzzy match exists", () => {
    const r = resolveRequestedSkills(["zzzzzz"], allSkills);
    expect(r.unknown).toHaveLength(1);
    expect(r.unknown[0]!.name).toBe("zzzzzz");
    expect(r.unknown[0]!.suggestions).toEqual([]);
  });

  it("handles mix of known and unknown skills", () => {
    const r = resolveRequestedSkills(["brainstorming", "nonexistent", "writing-plans"], allSkills);
    expect(r.resolved.map((s) => s.name)).toEqual(["brainstorming", "writing-plans"]);
    expect(r.unknown).toHaveLength(1);
    expect(r.unknown[0]!.name).toBe("nonexistent");
  });

  it("resolves empty request list to empty results", () => {
    const r = resolveRequestedSkills([], allSkills);
    expect(r.resolved).toEqual([]);
    expect(r.unknown).toEqual([]);
  });

  it("limits suggestions to at most 3", () => {
    const manySkills = Array.from({ length: 10 }, (_, i) => ({
      name: `debug-tool-${i}`,
      filePath: `/skills/debug-tool-${i}/SKILL.md`,
    }));
    const r = resolveRequestedSkills(["debug"], manySkills);
    expect(r.unknown[0]!.suggestions.length).toBeLessThanOrEqual(3);
  });
});
