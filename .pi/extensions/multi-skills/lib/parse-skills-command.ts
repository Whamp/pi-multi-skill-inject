export type ParseSuccess = { ok: true; value: { skills: string[]; prompt: string } };
export type ParseFailure = { ok: false; error: string };
export type ParseResult = ParseSuccess | ParseFailure;

export function parseSkillsCommandArgs(args: string): ParseResult {
  const trimmed = args.trim();
  if (!trimmed) {
    return { ok: false, error: "Usage: /skills <skill1,skill2> <prompt>" };
  }

  const firstSpace = trimmed.indexOf(" ");
  if (firstSpace <= 0) {
    return { ok: false, error: "Prompt is required after the skill list." };
  }

  const listPart = trimmed.slice(0, firstSpace);
  const prompt = trimmed.slice(firstSpace + 1).trim();
  if (!prompt) {
    return { ok: false, error: "Prompt is required after the skill list." };
  }

  const seen = new Set<string>();
  const skills: string[] = [];
  for (const raw of listPart.split(",")) {
    const s = raw.trim();
    if (!s) continue;
    if (!seen.has(s)) {
      seen.add(s);
      skills.push(s);
    }
  }

  if (skills.length === 0) {
    return { ok: false, error: "At least one skill is required." };
  }

  return { ok: true, value: { skills, prompt } };
}
