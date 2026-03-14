import { describe, expect, it } from "vitest";
import { parseSkillsCommandArgs } from "../../.pi/extensions/multi-skills/lib/parse-skills-command.js";

describe("parseSkillsCommandArgs", () => {
  it("parses comma-separated skills and required prompt", () => {
    const result = parseSkillsCommandArgs("brainstorming,software-engineering build command");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skills).toEqual(["brainstorming", "software-engineering"]);
      expect(result.value.prompt).toBe("build command");
    }
  });

  it("parses a single skill with prompt", () => {
    const result = parseSkillsCommandArgs("brainstorming do the thing");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skills).toEqual(["brainstorming"]);
      expect(result.value.prompt).toBe("do the thing");
    }
  });

  it("preserves order and removes duplicates", () => {
    const result = parseSkillsCommandArgs("a,b,a do work");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skills).toEqual(["a", "b"]);
    }
  });

  it("trims leading whitespace from full args before parsing", () => {
    const result = parseSkillsCommandArgs("  a,b  do work");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skills).toEqual(["a", "b"]);
    }
  });

  it("fails when prompt is missing (skill list only)", () => {
    const result = parseSkillsCommandArgs("brainstorming,software-engineering");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Prompt is required");
    }
  });

  it("fails when args are empty", () => {
    const result = parseSkillsCommandArgs("");
    expect(result.ok).toBe(false);
  });

  it("fails when args are only whitespace", () => {
    const result = parseSkillsCommandArgs("   ");
    expect(result.ok).toBe(false);
  });

  it("skips empty segments from trailing/leading commas", () => {
    const result = parseSkillsCommandArgs(",a,,b, do work");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.skills).toEqual(["a", "b"]);
    }
  });

  it("prompt preserves full text after first space", () => {
    const result = parseSkillsCommandArgs("a build a multi-word prompt with spaces");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.prompt).toBe("build a multi-word prompt with spaces");
    }
  });
});
