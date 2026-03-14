export interface Completion {
  value: string;
  label: string;
}

/**
 * Compute argument completions for the /skills command.
 *
 * `prefix` is everything the user has typed after `/skills `.
 * `allSkillNames` is the full list of available skill names.
 *
 * Returns null when no completions are available.
 *
 * Invariants:
 *  - Every returned `value` starts with the prefix up to and including the
 *    last comma, so accepting a completion preserves prior selections.
 *  - `label` is the bare skill name (what the user sees in the dropdown).
 *  - Already-selected skills (before the last comma) are excluded.
 *  - At least 1 character of the current token is required before suggesting.
 */
export function computeCompletions(
  prefix: string,
  allSkillNames: string[],
): Completion[] | null {
  const lastComma = prefix.lastIndexOf(",");
  const rawToken = lastComma === -1 ? prefix : prefix.slice(lastComma + 1);
  const currentToken = rawToken.trim();

  // Require at least 1 character before showing suggestions
  if (currentToken.length < 1) return null;

  // Already-selected skills (exclude from suggestions)
  const alreadySelected = new Set(
    lastComma === -1
      ? []
      : prefix
          .slice(0, lastComma)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
  );

  const filtered = allSkillNames
    .filter(
      (name) =>
        !alreadySelected.has(name) &&
        name.toLowerCase().includes(currentToken.toLowerCase()),
    )
    .slice(0, 10);

  if (filtered.length === 0) return null;

  // Build the value that pi will use to replace the entire argument text.
  // Re-join already-selected skills cleanly (no stray spaces) with the new name.
  const selectedList = [...alreadySelected];
  return filtered.map((name) => ({
    value: selectedList.length > 0
      ? selectedList.join(",") + "," + name
      : name,
    label: name,
  }));
}
