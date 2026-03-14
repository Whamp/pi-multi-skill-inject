# Manual TUI Test Checklist

## Prerequisites
- `cd` into a project with `.pi/extensions/multi-skills/` present
- Start `pi` (or `/reload` if already running)
- Verify startup header lists `skills` command

## Autocomplete

| Step | Input | Expected |
|------|-------|----------|
| 1 | `/skills ` then Tab | No suggestions (0 chars typed) |
| 2 | `/skills b` | Dropdown with skills matching `b` (e.g. brainstorming) |
| 3 | `/skills brainstorming,s` | Dropdown filters for `s`; `brainstorming` excluded |

## Happy Path

| Step | Input | Expected |
|------|-------|----------|
| 1 | `/skills brainstorming,software-engineering draft a plan` | Model receives both `<skill>` blocks + prompt |
| 2 | Check toast | `Injected 2 skills: brainstorming, software-engineering` |

## Strict Failure

| Step | Input | Expected |
|------|-------|----------|
| 1 | `/skills brainstorming,not-real draft a plan` | Error toast, no model prompt sent |
| 2 | `/skills zzzzz draft a plan` | Error toast with no suggestions section |

## Edge Cases

| Step | Input | Expected |
|------|-------|----------|
| 1 | `/skills brainstorming` | Error: prompt required |
| 2 | `/skills` | Error: usage message |
| 3 | `/skills a,a,a do work` | De-duplicated to single `a` (then fails if `a` unknown) |
