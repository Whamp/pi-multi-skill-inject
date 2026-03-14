import { readFileSync } from "node:fs";
import { dirname } from "node:path";

export interface SkillRef {
  name: string;
  filePath: string;
}

export function renderSkillBlocks(skills: SkillRef[]): string {
  if (skills.length === 0) return "";
  if (skills.length === 1) return renderOne(skills[0]!);

  // Pi's TUI only collapses a single <skill> block per message.
  // Wrap all skills in one block so they render as a collapsed unit.
  const combinedName = skills.map((s) => s.name).join(", ");
  const sections = skills.map((skill) => {
    const raw = readFileSync(skill.filePath, "utf-8");
    const body = stripFrontmatter(raw).trim();
    const baseDir = dirname(skill.filePath);
    return [
      `## ${skill.name}`,
      `References are relative to ${baseDir}.`,
      "",
      body,
    ].join("\n");
  });

  // Use the first skill's path as the location attribute
  return [
    `<skill name="${escapeAttr(combinedName)}" location="${escapeAttr(skills[0]!.filePath)}">`,
    sections.join("\n\n"),
    "</skill>",
  ].join("\n");
}

function renderOne(skill: SkillRef): string {
  const raw = readFileSync(skill.filePath, "utf-8");
  const body = stripFrontmatter(raw).trim();
  const baseDir = dirname(skill.filePath);

  return [
    `<skill name="${escapeAttr(skill.name)}" location="${escapeAttr(skill.filePath)}">`,
    `References are relative to ${escapeAttr(baseDir)}.`,
    "",
    body,
    "</skill>",
  ].join("\n");
}

function stripFrontmatter(content: string): string {
  const s = content.replace(/\r\n/g, "\n");
  if (!s.startsWith("---\n")) return s;
  const end = s.indexOf("\n---\n", 4);
  if (end === -1) return s;
  return s.slice(end + 5);
}

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
