import { execSync, type ExecSyncOptions } from "node:child_process";

const EXEC_OPTS: ExecSyncOptions = { encoding: "utf8", timeout: 10_000 };

function sleepMs(ms: number): void {
  execSync(`sleep ${(ms / 1000).toFixed(3)}`);
}

function formatTmuxKey(key: string): string {
  if (/^[A-Z]/.test(key) || key.startsWith("C-")) return key;
  return `'${key.replaceAll("'", "'\\''")}'`;
}

export class TmuxHarness {
  constructor(
    private opts: {
      sessionName: string;
      width?: number;
      height?: number;
      env?: Record<string, string>;
      piFlags?: string[];
      extensionPath?: string;
    },
  ) {}

  start(): void {
    this.tryKill();

    const w = this.opts.width ?? 120;
    const h = this.opts.height ?? 40;
    const ext = this.opts.extensionPath ?? "./.pi/extensions/multi-skills/index.ts";
    const flags = (
      this.opts.piFlags ?? [
        "--no-session",
        "--no-skills",
        "--no-prompt-templates",
        "--no-extensions",
        "-e",
        ext,
        "--provider",
        "zai",
        "--model",
        "glm-4.7",
      ]
    ).join(" ");

    const envPrefix = Object.entries(this.opts.env ?? {})
      .map(([k, v]) => `${k}='${v}'`)
      .join(" ");

    const cmd = `${envPrefix ? envPrefix + " " : ""}pi ${flags} 2>&1`;
    execSync(
      `tmux new-session -d -s ${this.opts.sessionName} -x ${w} -y ${h} '${cmd}'`,
      EXEC_OPTS,
    );
  }

  waitFor(pattern: string | RegExp, timeoutMs = 15_000): string[] {
    const deadline = Date.now() + timeoutMs;
    const re = typeof pattern === "string" ? new RegExp(pattern) : pattern;
    while (Date.now() < deadline) {
      const lines = this.capture();
      if (lines.some((l) => re.test(l))) return lines;
      sleepMs(300);
    }
    const final = this.capture();
    throw new Error(
      `Timed out waiting for ${pattern} after ${timeoutMs}ms.\nScreen:\n${final.join("\n")}`,
    );
  }

  sendKeys(...keys: string[]): void {
    const escaped = keys.map(formatTmuxKey).join(" ");
    execSync(
      `tmux send-keys -t ${this.opts.sessionName} ${escaped}`,
      EXEC_OPTS,
    );
    sleepMs(200);
  }

  capture(): string[] {
    const out = execSync(`tmux capture-pane -t ${this.opts.sessionName} -p`, {
      ...EXEC_OPTS,
      timeout: 5000,
    }) as string;
    return out.split("\n");
  }

  stop(): void {
    this.tryKill();
  }

  private tryKill(): void {
    try {
      execSync(
        `tmux kill-session -t ${this.opts.sessionName} 2>/dev/null`,
        EXEC_OPTS,
      );
    } catch {
      /* Session didn't exist */
    }
  }
}
