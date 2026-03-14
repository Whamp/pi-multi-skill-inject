import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { TmuxHarness } from "./tmux-harness.js";

const PROJECT_ROOT = resolve(import.meta.dirname, "../..");
const EXT_PATH = resolve(PROJECT_ROOT, ".pi/extensions/multi-skills/index.ts");
const FIXTURE_ALPHA = resolve(PROJECT_ROOT, "tests/e2e/fixtures/fake-alpha");
const FIXTURE_BETA = resolve(PROJECT_ROOT, "tests/e2e/fixtures/fake-beta");

function sleepMs(ms: number): void {
  execSync(`sleep ${(ms / 1000).toFixed(3)}`);
}

describe("/skills command e2e", () => {
  let harness: TmuxHarness;

  beforeAll(() => {
    harness = new TmuxHarness({
      sessionName: "e2e-skills-cmd",
      width: 140,
      height: 45,
      piFlags: [
        "--no-session",
        "--no-skills",
        "--no-prompt-templates",
        "--no-extensions",
        "-e",
        EXT_PATH,
        "--skill",
        FIXTURE_ALPHA,
        "--skill",
        FIXTURE_BETA,
        "--provider",
        "zai",
        "--model",
        "glm-4.7",
      ],
    });
    harness.start();
    harness.waitFor(/glm-4\.7/, 15_000);
  });

  afterAll(() => {
    harness.stop();
  });

  beforeEach(() => {
    // Clear editor state: Ctrl+C clears editor, Escape aborts streaming
    harness.sendKeys("Escape");
    sleepMs(300);
    harness.sendKeys("C-c");
    sleepMs(300);
  });

  it("shows usage error when no args provided", () => {
    harness.sendKeys("/skills", "Enter");
    const lines = harness.waitFor(/Usage:/, 5_000);
    const text = lines.join("\n");
    expect(text).toContain("Usage:");
  });

  it("shows prompt-required error when only skill list given", () => {
    // Escape dismisses autocomplete dropdown before Enter sends
    harness.sendKeys("/skills fake-alpha", "Escape", "Enter");
    const lines = harness.waitFor(/Prompt is required/, 5_000);
    const text = lines.join("\n");
    expect(text).toContain("Prompt is required");
  });

  it("aborts with unknown-skill error on invalid skill name", () => {
    harness.sendKeys("/skills fake-alpha,nonexistent test prompt", "Enter");
    const lines = harness.waitFor(/nonexistent/, 5_000);
    const text = lines.join("\n");
    expect(text).toContain("Unknown skills");
    expect(text).toContain("nonexistent");
  });

  it("shows no suggestion for completely unknown skill", () => {
    harness.sendKeys("/skills zzzzz test prompt", "Enter");
    const lines = harness.waitFor(/zzzzz/, 5_000);
    // Find the specific error line for zzzzz — it should NOT have "did you mean"
    const zzzLine = lines.find((l) => l.includes("zzzzz"));
    expect(zzzLine).toBeDefined();
    expect(zzzLine).not.toContain("did you mean");
  });

  it("shows fuzzy suggestion when partial match exists", () => {
    harness.sendKeys("/skills fake test prompt", "Enter");
    const lines = harness.waitFor(/did you mean/, 5_000);
    const text = lines.join("\n");
    expect(text).toContain("did you mean");
    expect(text).toMatch(/fake-alpha|fake-beta/);
  });

  it("injects both skills and sends prompt on happy path", () => {
    harness.sendKeys("/skills fake-alpha,fake-beta hello world", "Enter");

    // Check success toast
    const lines = harness.waitFor(/Injected 2 skills/, 5_000);
    const text = lines.join("\n");
    expect(text).toContain("Injected 2 skills: fake-alpha, fake-beta");
  });

  it("renders multi-skill injection as a single collapsed [skill] block", () => {
    harness.sendKeys("/skills fake-alpha,fake-beta test rendering", "Enter");

    // Wait for the collapsed skill block to appear
    const lines = harness.waitFor(/\[skill\]/, 8_000);
    const text = lines.join("\n");

    // Should show collapsed format with combined name
    expect(text).toMatch(/\[skill\].*fake-alpha, fake-beta/);

    // Should NOT show raw <skill> XML tags
    expect(text).not.toContain("<skill ");
    expect(text).not.toContain("</skill>");

    // User prompt should render separately
    expect(text).toContain("test rendering");
  });
});
