# pi-multi-skill-inject

A pi extension that adds `/skills <skill1,skill2,...> <prompt>` for injecting multiple skills in a single command.

## Install

Copy the `.pi/extensions/multi-skills/` directory into any project's `.pi/extensions/` folder.  
Pi auto-discovers it on startup (or after `/reload`).

## Usage

```text
/skills brainstorming,writing-plans design a new feature
```

This expands both `brainstorming` and `writing-plans` into `<skill>` blocks, appends your prompt, and sends the full payload to the model immediately.

### Autocomplete

Type `/skills ` then start typing a skill name. After 1 character, a dropdown appears with matching skills. Already-selected skills (before the last comma) are excluded from suggestions.

### Validation

- **Unknown skills abort the command.** No prompt is sent.
- If a typo has fuzzy matches among loaded skills, they are shown as suggestions.
- If no matches exist, only the unknown name is shown (no suggestion noise).

### Rules

- Comma-separated skill names (no spaces in the list)
- Prompt is required after the skill list
- Duplicates are removed (order preserved)
- First space after the comma list separates skills from prompt

## Examples

```text
# Two skills
/skills brainstorming,writing-plans plan a new auth system

# Single skill (works too)
/skills software-engineering review this codebase

# Typo — aborts with suggestion
/skills brain,writing-plans do work
#=> Error: Unknown skills:
#=>   brain (did you mean: brainstorming?)

# Total nonsense — aborts without suggestion
/skills zzzzz do work
#=> Error: Unknown skills:
#=>   zzzzz
```

## Development

```bash
pnpm install
pnpm run check    # lint + typecheck + test
pnpm run test     # vitest only
```
