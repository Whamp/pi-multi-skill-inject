export interface SkillLike {
  name: string;
  filePath: string;
  description?: string;
}

export interface UnknownSkill {
  name: string;
  suggestions: string[];
}

export interface ResolveResult {
  resolved: SkillLike[];
  unknown: UnknownSkill[];
}

export function resolveRequestedSkills(
  requested: string[],
  allSkills: SkillLike[],
): ResolveResult {
  const byName = new Map(allSkills.map((s) => [s.name, s]));
  const resolved: SkillLike[] = [];
  const unknown: UnknownSkill[] = [];

  for (const name of requested) {
    // Exact match
    const found = byName.get(name);
    if (found) {
      resolved.push(found);
      continue;
    }

    // Fuzzy candidates: input is a prefix or substring of the candidate name
    const candidates = allSkills.filter(
      (s) =>
        s.name.includes(name) || s.name.startsWith(name),
    );

    // Unambiguous match — auto-resolve
    if (candidates.length === 1) {
      resolved.push(candidates[0]!);
      continue;
    }

    unknown.push({
      name,
      suggestions: candidates.map((s) => s.name).slice(0, 3),
    });
  }

  return { resolved, unknown };
}
