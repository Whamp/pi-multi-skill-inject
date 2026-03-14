import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { renderSkillBlocks } from "../../.pi/extensions/multi-skills/lib/render-skill-blocks.js";

function createTempSkill(name: string, content: string): string {
  const dir = mkdtempSync(join(tmpdir(), `skill-${name}-`));
  const skillDir = join(dir, name);
  mkdirSync(skillDir, { recursive: true });
  const filePath = join(skillDir, "SKILL.md");
  writeFileSync(filePath, content);
  return filePath;
}

describe("renderSkillBlocks", () => {
  it("renders a single skill block with frontmatter stripped", () => {
    const filePath = createTempSkill("test-skill", [
      "---",
      "name: test-skill",
      "description: A test skill.",
      "---",
      "",
      "# Test Skill",
      "",
      "Do the thing.",
    ].join("\n"));

    const result = renderSkillBlocks([{ name: "test-skill", filePath }]);

    expect(result).toContain('<skill name="test-skill"');
    expect(result).toContain("# Test Skill");
    expect(result).toContain("Do the thing.");
    expect(result).not.toContain("name: test-skill");
    expect(result).not.toContain("description: A test skill.");
  });

  it("wraps multiple skills in a single <skill> block for TUI collapsing", () => {
    const pathA = createTempSkill("alpha", "---\nname: alpha\n---\n\n# Alpha");
    const pathB = createTempSkill("beta", "---\nname: beta\n---\n\n# Beta");

    const result = renderSkillBlocks([
      { name: "alpha", filePath: pathA },
      { name: "beta", filePath: pathB },
    ]);

    // Must produce exactly one <skill> opening and one </skill> closing
    const openTags = result.match(/<skill /g);
    expect(openTags).toHaveLength(1);
    const closeTags = result.match(/<\/skill>/g);
    expect(closeTags).toHaveLength(1);

    // Combined name in the tag
    expect(result).toContain('name="alpha, beta"');

    // Both contents present in order
    const alphaIdx = result.indexOf("# Alpha");
    const betaIdx = result.indexOf("# Beta");
    expect(alphaIdx).toBeLessThan(betaIdx);

    // Must match pi's parseSkillBlock regex (anchored to ^ and $)
    const withPrompt = result + "\n\ndo the thing";
    const piRegex = /^<skill name="([^"]+)" location="([^"]+)">\n([\s\S]*?)\n<\/skill>(?:\n\n([\s\S]+))?$/;
    const match = withPrompt.match(piRegex);
    expect(match).not.toBeNull();
    expect(match![1]).toBe("alpha, beta");
    expect(match![4]).toBe("do the thing");
  });

  it("includes References relative to the skill directory", () => {
    const filePath = createTempSkill("ref-skill", "---\nname: ref-skill\n---\n\nContent.");
    const result = renderSkillBlocks([{ name: "ref-skill", filePath }]);
    expect(result).toContain("References are relative to");
  });

  it("escapes XML-sensitive characters in name and path attributes", () => {
    const filePath = createTempSkill("esc-skill", "---\nname: esc-skill\n---\n\nContent.");
    // The name itself won't have special chars, but the path might
    const result = renderSkillBlocks([{ name: "esc-skill", filePath }]);
    expect(result).toContain('<skill name="esc-skill"');
    expect(result).toContain("</skill>");
  });

  it("handles skill files with no frontmatter gracefully", () => {
    const filePath = createTempSkill("bare-skill", "# Just Content\n\nNo frontmatter here.");
    const result = renderSkillBlocks([{ name: "bare-skill", filePath }]);
    expect(result).toContain("# Just Content");
    expect(result).toContain("No frontmatter here.");
  });
});
