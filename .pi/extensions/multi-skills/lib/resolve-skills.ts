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
    const found = byName.get(name);
    if (found) {
      resolved.push(found);
      continue;
    }

    const suggestions = allSkills
      .map((s) => s.name)
      .filter(
        (candidate) =>
          candidate.includes(name) ||
          name.includes(candidate) ||
          candidate.startsWith(name),
      )
      .slice(0, 3);

    unknown.push({ name, suggestions });
  }

  return { resolved, unknown };
}
