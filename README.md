# pi-multi-skill-inject

Inject multiple skills in a single command. Built-in `/skill:name` only handles one at a time — `/skills` handles many.

```text
/skills brainstorming,writing-plans design a new auth system
```

Both skills are merged into one collapsed block, sent immediately with your prompt.

## Install

```bash
pi install /path/to/pi-multi-skill-inject
```

Or project-local:

```bash
pi install /path/to/pi-multi-skill-inject -l
```

## Usage

```text
/skills <skill1,skill2,...> <prompt>
```

- Comma-separated skill names (whitespace around commas is tolerated)
- Prompt is required after the skill list
- Duplicates removed, order preserved
- Unambiguous prefixes auto-resolve (`brainstorm` → `brainstorming`)

### Autocomplete

Type `/skills ` then at least 1 character. Tab accepts the suggestion and preserves prior selections — `/skills brainstorming,soft` + Tab → `/skills brainstorming,software-engineering`. Already-selected skills are excluded from suggestions.

### Validation

Ambiguous or unknown skills abort the command — no prompt is sent.

```text
# Ambiguous prefix (matches multiple skills)
/skills writ do work
# Error: Unknown skills:
#   writ (did you mean: writing-plans, writing-clearly?)

# No match at all
/skills zzzzz do work
# Error: Unknown skills:
#   zzzzz
```

## Development

```bash
pnpm install
pnpm run check      # lint + typecheck + unit tests
pnpm run test       # unit tests only
pnpm run test:e2e   # TUI tests via tmux (requires pi + tmux)
```
