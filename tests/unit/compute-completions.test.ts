import { describe, expect } from "vitest";
import { it, fc } from "@fast-check/vitest";
import { computeCompletions } from "../../.pi/extensions/multi-skills/lib/compute-completions.js";

// A realistic set of skill names for testing
const SKILL_NAMES = [
  "brainstorming",
  "software-engineering",
  "writing-plans",
  "systematic-debugging",
  "test-driven-development",
  "visual-explainer",
  "brain",
  "librarian",
  "chrome-cdp",
  "uv-package-manager",
];

// Arbitrary: a non-empty subset of skill names (for "already selected" lists)
const skillSubset = fc
  .subarray(SKILL_NAMES, { minLength: 1 })
  .filter((arr) => arr.length < SKILL_NAMES.length);

describe("computeCompletions", () => {
  describe("prefix preservation", () => {
    it.prop([skillSubset])(
      "should preserve all prior selections in every completion value",
      (selected) => {
        // Pick a skill not yet selected to type a prefix of
        const remaining = SKILL_NAMES.filter((s) => !selected.includes(s));
        if (remaining.length === 0) return;
        const target = remaining[0]!;

        // Simulate: "a,b,c,<partial>"
        const prefix = selected.join(",") + "," + target.slice(0, 1);
        const completions = computeCompletions(prefix, SKILL_NAMES);
        if (!completions) return;

        for (const c of completions) {
          // Accepting the completion replaces the entire argument with c.value.
          // Parsing c.value by commas must yield all previously selected skills.
          const parts = c.value.split(",");
          for (const s of selected) {
            expect(parts).toContain(s);
          }
        }
      },
    );

    it.prop([skillSubset])(
      "should include the completed skill as the last comma-separated element",
      (selected) => {
        const remaining = SKILL_NAMES.filter((s) => !selected.includes(s));
        if (remaining.length === 0) return;
        const target = remaining[0]!;

        const prefix = selected.join(",") + "," + target.slice(0, 1);
        const completions = computeCompletions(prefix, SKILL_NAMES);
        if (!completions) return;

        for (const c of completions) {
          const parts = c.value.split(",");
          const lastPart = parts[parts.length - 1]!;
          // The last element must be a valid skill name
          expect(SKILL_NAMES).toContain(lastPart);
          // The label must match the last element (what the user sees)
          expect(c.label).toBe(lastPart);
        }
      },
    );
  });

  describe("already-selected exclusion", () => {
    it.prop([skillSubset])(
      "should never suggest a skill that is already selected",
      (selected) => {
        const remaining = SKILL_NAMES.filter((s) => !selected.includes(s));
        if (remaining.length === 0) return;
        const target = remaining[0]!;

        const prefix = selected.join(",") + "," + target.slice(0, 1);
        const completions = computeCompletions(prefix, SKILL_NAMES);
        if (!completions) return;

        const selectedSet = new Set(selected);
        for (const c of completions) {
          expect(selectedSet.has(c.label)).toBe(false);
        }
      },
    );
  });

  describe("token threshold", () => {
    it.prop([skillSubset])(
      "should return null when current token is empty (trailing comma)",
      (selected) => {
        const prefix = selected.join(",") + ",";
        const result = computeCompletions(prefix, SKILL_NAMES);
        expect(result).toBeNull();
      },
    );

    it("should return null for empty prefix", () => {
      const result = computeCompletions("", SKILL_NAMES);
      expect(result).toBeNull();
    });
  });

  describe("value is parseable", () => {
    it.prop([
      fc.constantFrom(...SKILL_NAMES),
      fc.integer({ min: 1, max: 5 }),
    ])(
      "should produce values where comma count equals selected count",
      (target, chainLength) => {
        // Build a chain of completions: start with one skill, then keep adding
        const chain = SKILL_NAMES.filter((s) => s !== target).slice(
          0,
          chainLength,
        );
        if (chain.length === 0) return;

        // Simulate selecting chain[0], chain[1], ..., then typing prefix of target
        const prefix = chain.join(",") + "," + target.slice(0, 1);
        const completions = computeCompletions(prefix, SKILL_NAMES);
        if (!completions) return;

        // Find the completion for our target
        const match = completions.find((c) => c.label === target);
        if (!match) return;

        const parts = match.value.split(",");
        // Total parts = previously selected + the new one
        expect(parts).toHaveLength(chain.length + 1);
      },
    );
  });

  describe("whitespace tolerance", () => {
    it.prop([skillSubset, fc.constantFrom(" ", "  ")])(
      "should produce clean comma-separated values regardless of whitespace around commas",
      (selected, ws) => {
        const remaining = SKILL_NAMES.filter((s) => !selected.includes(s));
        if (remaining.length === 0) return;
        const target = remaining[0]!;

        // Simulate various whitespace patterns the user might produce
        const prefix = selected.join("," + ws) + "," + ws + target.slice(0, 1);
        const completions = computeCompletions(prefix, SKILL_NAMES);
        if (!completions) return;

        for (const c of completions) {
          // Value must never contain spaces
          expect(c.value).not.toContain(" ");
          // All prior selections must still be present
          const parts = c.value.split(",");
          for (const s of selected) {
            expect(parts).toContain(s);
          }
        }
      },
    );
  });

  describe("single skill (no comma)", () => {
    it.prop([fc.constantFrom(...SKILL_NAMES)])(
      "should return value equal to label when no prior selection",
      (target) => {
        const prefix = target.slice(0, 1);
        const completions = computeCompletions(prefix, SKILL_NAMES);
        if (!completions) return;

        for (const c of completions) {
          expect(c.value).toBe(c.label);
        }
      },
    );
  });
});
