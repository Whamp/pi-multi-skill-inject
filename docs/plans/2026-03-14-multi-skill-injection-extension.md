# Multi-Skill Injection Extension Implementation Plan

> **REQUIRED SUB-SKILL:** Use the executing-plans skill to implement this plan task-by-task.

**Goal:** Build a project-local pi extension that adds `/skills <skill1,skill2,...> <prompt>` with strict validation, immediate send, and skill-aware argument completion.

**Architecture:** Implement the feature as a registered extension command (`/skills`) that parses comma-separated skill names, resolves them against loaded skill commands, expands the selected skills into `<skill ...>` blocks, and immediately sends the expanded payload as a user message. Keep parsing, resolution, and expansion in small pure modules so behavior is unit-testable without spinning up the TUI.

**Tech Stack:** TypeScript, Vitest, pi extension API (`registerCommand`, `sendUserMessage`, `getCommands`), Node `fs`.

**Out of Scope:** Modifying pi core; extending `/skill:name` built-in syntax; preview-mode UX; interactive conflict dialogs; automatic skill installation.

**Open Questions:** None.

---

## Verification Criteria

How to confirm the plan is fully implemented:

- [ ] `/skills brainstorming,software-engineering summarize this task` injects both skills and immediately sends one prompt.
- [ ] Unknown skills abort execution and send no model prompt.
- [ ] Unknown-skill suggestions are shown only when fuzzy matches exist; no suggestion section is shown when there are no matches.
- [ ] Comma-list parsing preserves order and de-duplicates repeated skills.
- [ ] Argument autocomplete appears only after at least 1 character in the current token and returns skill names as dropdown options.
- [ ] `pnpm run test`, `pnpm run typecheck`, and `pnpm run lint` pass.

## Shared Infrastructure (if multi-module)

List shared abstractions extracted during structural review:

- `./.pi/extensions/multi-skills/lib/parse-skills-command.ts` — parses `/skills` arguments into `{ selectedSkills, prompt }` with validation errors.
- `./.pi/extensions/multi-skills/lib/resolve-skills.ts` — maps requested skills to loaded skill metadata and builds unknown/match diagnostics.
- `./.pi/extensions/multi-skills/lib/render-skill-blocks.ts` — converts resolved skill files into escaped `<skill ...>` blocks.
- `./.pi/extensions/multi-skills/index.ts` — thin command orchestration layer (autocomplete, validation policy, send behavior).

## Seam Validation

For each boundary where one module's output feeds the next:

| Seam | Validation | Type |
|------|-----------|------|
| Raw `/skills` args → parsed skill list/prompt | Unit tests for empty prompt, duplicate skills, whitespace trimming, and malformed input | preflight |
| Parsed skill list → resolved loaded skills | Unit tests for full hit, partial miss, full miss, and deterministic order | cross-check |
| Unknown skills → user-visible diagnostics | Unit tests assert “no suggestions section” when match list is empty | cross-check |
| Resolved skills → `<skill>` block text | Unit tests for frontmatter stripping, attribute escaping, and exact output ordering | cross-check |
| Command handler → model turn | Integration test with a stubbed `pi.sendUserMessage` verifies one immediate send on success and zero sends on failure | contract test |
| Autocomplete token → skill suggestions | Unit tests for “0 chars => null” and “>=1 char => filtered list” behavior | preflight |

## Risks & Mitigations (optional — include for complex/risky plans)

- **Risk:** Suggestion matching differs from user expectations for abbreviations. **Mitigation:** keep matching deterministic and test explicit examples (`soft` → `software-engineering`).
- **Risk:** Reading skill files directly can fail on permissions/path changes. **Mitigation:** surface concise command error and abort send.

## Alternatives Considered (optional — include when non-obvious choices were made)

- **Rejected approach:** `input`-event rewrite for `/skills:...`. **Why rejected:** weaker discoverability and worse command-argument autocomplete UX than a first-class `/skills` command.

---

### Task 1: Scaffold extension test workspace

**TDD:** Direct — repository/tooling bootstrap has no behavior to unit-test yet.

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `eslint.config.js`
- Create: `.gitignore`
- Create: `README.md`

**Step 1: Create package manifest and scripts**

```json
{
  "name": "pi-multi-skill-inject",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "check": "pnpm run lint && pnpm run typecheck && pnpm run test"
  },
  "devDependencies": {
    "@mariozechner/pi-coding-agent": "*",
    "@types/node": "^24.0.0",
    "eslint": "^9.0.0",
    "typescript": "^5.8.0",
    "vitest": "^3.0.0"
  }
}
```

**Step 2: Add TS/Vitest/Eslint base configs**

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
```

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "skipLibCheck": true,
    "types": ["node", "vitest/globals"]
  },
  "include": [".pi/extensions/**/*.ts", "tests/**/*.ts"]
}
```

**Step 3: Install dependencies**

Run: `pnpm install`
Expected: lockfile created and install completes with exit code 0.

**Step 4: Verify empty baseline**

Run: `pnpm run check`
Expected: lint/typecheck/test run successfully (tests may report 0 tests at this point).

**Step 5: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts eslint.config.js .gitignore README.md pnpm-lock.yaml
git commit -m "chore: scaffold extension workspace for multi-skill command"
```

---

### Task 2: Write failing parser tests for `/skills` argument contract

**TDD:** Full cycle

**Files:**
- Create: `tests/unit/parse-skills-command.test.ts`
- Test: `tests/unit/parse-skills-command.test.ts`

**Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import { parseSkillsCommandArgs } from "../../.pi/extensions/multi-skills/lib/parse-skills-command";

describe("parseSkillsCommandArgs", () => {
  it("parses comma-separated skills and required prompt", () => {
    const result = parseSkillsCommandArgs("brainstorming,software-engineering build command");
    expect(result.ok).toBe(true);
  });

  it("preserves order and removes duplicates", () => {
    const result = parseSkillsCommandArgs("a,b,a do work");
    expect(result.ok && result.value.skills).toEqual(["a", "b"]);
  });

  it("fails when prompt is missing", () => {
    const result = parseSkillsCommandArgs("brainstorming,software-engineering");
    expect(result.ok).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `pnpm vitest tests/unit/parse-skills-command.test.ts --run`
Expected: FAIL with module-not-found for `parse-skills-command`.

**Step 3: Commit red test**

```bash
git add tests/unit/parse-skills-command.test.ts
git commit -m "test: define parser contract for /skills arguments"
```

---

### Task 3: Implement parser module to satisfy tests

**TDD:** Full cycle

**Files:**
- Create: `.pi/extensions/multi-skills/lib/parse-skills-command.ts`
- Modify: `tests/unit/parse-skills-command.test.ts` (only if assertion refinement is needed)

**Step 1: Implement minimal parser**

```ts
export type ParseSuccess = { ok: true; value: { skills: string[]; prompt: string } };
export type ParseFailure = { ok: false; error: string };
export type ParseResult = ParseSuccess | ParseFailure;

export function parseSkillsCommandArgs(args: string): ParseResult {
  const trimmed = args.trim();
  const firstSpace = trimmed.indexOf(" ");
  if (firstSpace <= 0) return { ok: false, error: "Usage: /skills <skill1,skill2> <prompt>" };

  const listPart = trimmed.slice(0, firstSpace);
  const prompt = trimmed.slice(firstSpace + 1).trim();
  if (!prompt) return { ok: false, error: "Prompt is required after the skill list." };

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

  if (skills.length === 0) return { ok: false, error: "At least one skill is required." };
  return { ok: true, value: { skills, prompt } };
}
```

**Step 2: Run tests to verify they pass**

Run: `pnpm vitest tests/unit/parse-skills-command.test.ts --run`
Expected: PASS with all parser tests green.

**Step 3: Commit**

```bash
git add .pi/extensions/multi-skills/lib/parse-skills-command.ts tests/unit/parse-skills-command.test.ts
git commit -m "feat: implement /skills argument parser"
```

---

### Task 4: Write failing resolution/suggestion tests

**TDD:** Full cycle

**Files:**
- Create: `tests/unit/resolve-skills.test.ts`
- Test: `tests/unit/resolve-skills.test.ts`

**Step 1: Write tests for strict validation and suggestion policy**

```ts
import { describe, expect, it } from "vitest";
import { resolveRequestedSkills } from "../../.pi/extensions/multi-skills/lib/resolve-skills";

const skills = [
  { name: "brainstorming", filePath: "/tmp/brainstorming/SKILL.md" },
  { name: "software-engineering", filePath: "/tmp/software-engineering/SKILL.md" },
];

describe("resolveRequestedSkills", () => {
  it("resolves known skills in request order", () => {
    const r = resolveRequestedSkills(["software-engineering", "brainstorming"], skills);
    expect(r.unknown).toEqual([]);
    expect(r.resolved.map((s) => s.name)).toEqual(["software-engineering", "brainstorming"]);
  });

  it("returns fuzzy suggestions only when matches exist", () => {
    const r = resolveRequestedSkills(["soft"], skills);
    expect(r.unknown[0]?.suggestions.length).toBeGreaterThan(0);
  });

  it("returns no suggestion section when there are no matches", () => {
    const r = resolveRequestedSkills(["zzzz"], skills);
    expect(r.unknown[0]?.suggestions).toEqual([]);
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `pnpm vitest tests/unit/resolve-skills.test.ts --run`
Expected: FAIL with module-not-found for `resolve-skills`.

**Step 3: Commit red tests**

```bash
git add tests/unit/resolve-skills.test.ts
git commit -m "test: define skill resolution and suggestion behavior"
```

---

### Task 5: Implement resolver with deterministic fuzzy suggestions

**TDD:** Full cycle

**Files:**
- Create: `.pi/extensions/multi-skills/lib/resolve-skills.ts`
- Modify: `tests/unit/resolve-skills.test.ts` (only if test fixtures need typed fields)

**Step 1: Implement resolver**

```ts
export interface SkillLike {
  name: string;
  filePath: string;
  description?: string;
}

export interface UnknownSkill {
  name: string;
  suggestions: string[];
}

export function resolveRequestedSkills(requested: string[], allSkills: SkillLike[]): {
  resolved: SkillLike[];
  unknown: UnknownSkill[];
} {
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
      .filter((candidate) => candidate.includes(name) || name.includes(candidate) || candidate.startsWith(name))
      .slice(0, 3);

    unknown.push({ name, suggestions });
  }

  return { resolved, unknown };
}
```

**Step 2: Run focused tests**

Run: `pnpm vitest tests/unit/resolve-skills.test.ts --run`
Expected: PASS.

**Step 3: Commit**

```bash
git add .pi/extensions/multi-skills/lib/resolve-skills.ts tests/unit/resolve-skills.test.ts
git commit -m "feat: resolve requested skills with strict unknown handling"
```

---

### Task 6: Write failing expansion + command orchestration tests

**TDD:** Full cycle

**Files:**
- Create: `tests/unit/render-skill-blocks.test.ts`
- Create: `tests/unit/skills-command-handler.test.ts`

**Step 1: Add expansion tests**

```ts
import { describe, expect, it } from "vitest";
import { renderSkillBlocks } from "../../.pi/extensions/multi-skills/lib/render-skill-blocks";

it("renders ordered <skill> blocks with frontmatter stripped", () => {
  // Use temp fixture SKILL.md files and assert exact output snapshot
});
```

**Step 2: Add handler tests (stub send behavior)**

```ts
it("sends exactly one message when all skills resolve", async () => {
  // mock: getCommands(), sendUserMessage(), ui.notify()
  // assert one send with expanded content
});

it("sends zero messages when any unknown skill exists", async () => {
  // assert strict abort
});
```

**Step 3: Run tests to confirm failure**

Run: `pnpm vitest tests/unit/render-skill-blocks.test.ts tests/unit/skills-command-handler.test.ts --run`
Expected: FAIL because renderer/handler modules are not implemented.

**Step 4: Commit red tests**

```bash
git add tests/unit/render-skill-blocks.test.ts tests/unit/skills-command-handler.test.ts
git commit -m "test: define skill block rendering and strict send orchestration"
```

---

### Task 7: Implement renderer and `/skills` extension command

**TDD:** Full cycle

**Files:**
- Create: `.pi/extensions/multi-skills/lib/render-skill-blocks.ts`
- Create: `.pi/extensions/multi-skills/index.ts`
- Modify: `tests/unit/skills-command-handler.test.ts` (test harness wiring)
- Modify: `tests/unit/render-skill-blocks.test.ts` (fixture/assertion refinements)

**Step 1: Implement `<skill>` renderer helper**

```ts
export function renderSkillBlocks(resolved: Array<{ name: string; filePath: string }>): string {
  // read file, strip frontmatter, escape attrs, include "References are relative to ..."
  return "...";
}
```

**Step 2: Implement `/skills` command and argument completions**

```ts
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.registerCommand("skills", {
    description: "Inject multiple skills: /skills <a,b,c> <prompt>",
    getArgumentCompletions: (prefix) => {
      // return null until at least 1 character in current comma token
      // return filtered skill names as dropdown items
      return null;
    },
    handler: async (args, ctx) => {
      // parse args
      // resolve skills from pi.getCommands() source === "skill"
      // strict abort on unknown
      // include suggestions only when non-empty
      // on success: pi.sendUserMessage(expandedPayload)
      // minimal toast: "Injected N skills: ..."
    },
  });
}
```

**Step 3: Run all tests**

Run: `pnpm run test`
Expected: PASS.

**Step 4: Run static checks**

Run: `pnpm run typecheck && pnpm run lint`
Expected: both commands exit 0.

**Step 5: Commit**

```bash
git add .pi/extensions/multi-skills/index.ts .pi/extensions/multi-skills/lib/render-skill-blocks.ts tests/unit/render-skill-blocks.test.ts tests/unit/skills-command-handler.test.ts
git commit -m "feat: add /skills command for strict multi-skill injection"
```

---

### Task 8: End-to-end validation in pi interactive mode (including autocomplete)

**TDD:** Modify-and-verify — behavior spans pi runtime + TUI interactions.

**Files:**
- Modify: `README.md` (usage, examples, known limits)
- Create: `docs/plans/manual-test-notes-multi-skills.md` (optional run log)

**Step 1: Start pi with project extension loaded**

Run: `pi`
Expected: startup header lists `multi-skills` extension command `skills`.

**Step 2: Validate autocomplete policy**

Manual checks:
1. Type `/skills ` then `Tab` → no suggestions before 1 char in current token.
2. Type `/skills b` → dropdown appears with matching skills.
3. Type `/skills brainstorming,s` → dropdown filters for second token.

Expected: behavior matches policy exactly.

**Step 3: Validate happy path + strict failure path**

Manual checks:
1. `/skills brainstorming,software-engineering draft a plan` sends immediately; success toast appears.
2. `/skills brainstorming,not-a-real-skill draft a plan` aborts; no send occurs.
3. For a nonsense typo with no fuzzy neighbors, error contains unknown name only (no suggestion section).

Expected: strict validation + conditional suggestion rendering.

**Step 4: Final regression run**

Run: `pnpm run check`
Expected: lint/typecheck/test all green.

**Step 5: Commit**

```bash
git add README.md docs/plans/manual-test-notes-multi-skills.md
git commit -m "docs: add /skills usage and manual verification notes"
```
