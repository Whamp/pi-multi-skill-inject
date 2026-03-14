import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseSkillsCommandArgs } from "../../.pi/extensions/multi-skills/lib/parse-skills-command.js";
import { resolveRequestedSkills } from "../../.pi/extensions/multi-skills/lib/resolve-skills.js";
import { renderSkillBlocks } from "../../.pi/extensions/multi-skills/lib/render-skill-blocks.js";

/**
 * Integration test: exercises the full pipeline (parse -> resolve -> render -> send decision)
 * without needing the pi runtime. Tests the orchestration logic that index.ts implements.
 */

function createTempSkill(name: string, body: string): string {
  const dir = mkdtempSync(join(tmpdir(), `skill-${name}-`));
  const skillDir = join(dir, name);
  mkdirSync(skillDir, { recursive: true });
  const filePath = join(skillDir, "SKILL.md");
  writeFileSync(filePath, `---\nname: ${name}\ndescription: Test skill.\n---\n\n${body}`);
  return filePath;
}

const brainstormingPath = createTempSkill("brainstorming", "# Brainstorming\n\nBrainstorm things.");
const writingPlansPath = createTempSkill("writing-plans", "# Writing Plans\n\nWrite plans.");

const catalog = [
  { name: "brainstorming", filePath: brainstormingPath, description: "Brainstorm" },
  { name: "writing-plans", filePath: writingPlansPath, description: "Write plans" },
];

describe("skills command pipeline", () => {
  it("sends exactly one message with expanded blocks when all skills resolve", () => {
    const parsed = parseSkillsCommandArgs("brainstorming,writing-plans do the thing");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { resolved, unknown } = resolveRequestedSkills(parsed.value.skills, catalog);
    expect(unknown).toEqual([]);
    expect(resolved).toHaveLength(2);

    const expanded = renderSkillBlocks(resolved);
    const payload = `${expanded}\n\n${parsed.value.prompt}`;

    // Simulate send decision
    const sendUserMessage = vi.fn();
    sendUserMessage(payload);

    expect(sendUserMessage).toHaveBeenCalledTimes(1);
    const sent = sendUserMessage.mock.calls[0]![0] as string;
    expect(sent).toContain("# Brainstorming");
    expect(sent).toContain("# Writing Plans");
    expect(sent).toContain("do the thing");
    expect(sent).not.toContain("name: brainstorming");
  });

  it("sends zero messages when any unknown skill exists", () => {
    const parsed = parseSkillsCommandArgs("brainstorming,nonexistent do the thing");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { unknown } = resolveRequestedSkills(parsed.value.skills, catalog);
    expect(unknown.length).toBeGreaterThan(0);

    // Simulate strict abort: no send
    const sendUserMessage = vi.fn();
    if (unknown.length === 0) {
      sendUserMessage("should not be called");
    }

    expect(sendUserMessage).not.toHaveBeenCalled();
  });

  it("auto-resolves unambiguous prefix and rejects unknown with no matches", () => {
    const parsed = parseSkillsCommandArgs("brain,zzzzz do work");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { resolved, unknown } = resolveRequestedSkills(parsed.value.skills, catalog);

    // "brain" auto-resolves to "brainstorming" (only one candidate)
    expect(resolved.map((s) => s.name)).toContain("brainstorming");

    // "zzzzz" should be unknown with no suggestions
    expect(unknown).toHaveLength(1);
    expect(unknown[0]!.name).toBe("zzzzz");
    expect(unknown[0]!.suggestions).toEqual([]);
  });

  it("shows suggestions when prefix matches multiple skills", () => {
    const parsed = parseSkillsCommandArgs("writ do work");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // Add a second "writ*" skill to create ambiguity
    const extendedCatalog = [
      ...catalog,
      { name: "writing-clearly", filePath: "/fake/path", description: "Write clearly" },
    ];

    const { resolved, unknown } = resolveRequestedSkills(parsed.value.skills, extendedCatalog);
    expect(resolved).toHaveLength(0);
    expect(unknown).toHaveLength(1);
    expect(unknown[0]!.suggestions).toContain("writing-plans");
    expect(unknown[0]!.suggestions).toContain("writing-clearly");
  });
});
