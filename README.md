# pi-multi-skill-inject

Inject multiple skills in a single command. Built-in `/skill:name` only handles one at a time — `/skills` handles many.

```text
/skills brainstorming,writing-plans design a new auth system
```

Both skills expand into `<skill>` blocks and send immediately with your prompt.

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

- Comma-separated skill names, no spaces in the list
- Prompt is required after the skill list
- Duplicates removed, order preserved
- First space after the comma list separates skills from prompt

### Autocomplete

Type `/skills ` then at least 1 character. A dropdown appears with matching skills. Already-selected skills (before the last comma) are excluded.

### Validation

Unknown skills abort the command — no prompt is sent.

```text
/skills brain,writing-plans do work
# Error: Unknown skills:
#   brain (did you mean: brainstorming?)

/skills zzzzz do work
# Error: Unknown skills:
#   zzzzz
```

Fuzzy suggestions appear only when matches exist.

## Development

```bash
pnpm install
pnpm run check      # lint + typecheck + unit tests
pnpm run test       # unit tests only
pnpm run test:e2e   # TUI tests via tmux (requires pi + tmux)
```
