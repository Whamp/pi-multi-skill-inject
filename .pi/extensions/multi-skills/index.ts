import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { parseSkillsCommandArgs } from "./lib/parse-skills-command.js";
import { resolveRequestedSkills } from "./lib/resolve-skills.js";
import { renderSkillBlocks } from "./lib/render-skill-blocks.js";
import { computeCompletions } from "./lib/compute-completions.js";

const SKILL_CMD_PREFIX = "skill:";

export default function (pi: ExtensionAPI) {
  pi.registerCommand("skills", {
    description: "Inject multiple skills: /skills <a,b,c> <prompt>",

    getArgumentCompletions(prefix) {
      return computeCompletions(prefix, getSkillNames(pi));
    },

    async handler(args, ctx) {
      const parsed = parseSkillsCommandArgs(args);
      if (!parsed.ok) {
        ctx.ui.notify(parsed.error, "error");
        return;
      }

      const { skills: requestedSkills, prompt } = parsed.value;

      // Build skill catalog from loaded commands
      const skillCatalog = getSkillCatalog(pi);

      const { resolved, unknown } = resolveRequestedSkills(
        requestedSkills,
        skillCatalog,
      );

      // Strict validation: abort if any unknown
      if (unknown.length > 0) {
        const lines = unknown.map((u) => {
          if (u.suggestions.length > 0) {
            return `  ${u.name} (did you mean: ${u.suggestions.join(", ")}?)`;
          }
          return `  ${u.name}`;
        });
        ctx.ui.notify(`Unknown skills:\n${lines.join("\n")}`, "error");
        return;
      }

      // Render skill blocks and send
      const expanded = renderSkillBlocks(resolved);
      const payload = `${expanded}\n\n${prompt}`;

      pi.sendUserMessage(payload);
      ctx.ui.notify(
        `Injected ${resolved.length} skill${resolved.length === 1 ? "" : "s"}: ${resolved.map((s) => s.name).join(", ")}`,
        "info",
      );
    },
  });
}

function getSkillNames(pi: ExtensionAPI): string[] {
  return pi
    .getCommands()
    .filter((c) => c.source === "skill" && c.name.startsWith(SKILL_CMD_PREFIX))
    .map((c) => c.name.slice(SKILL_CMD_PREFIX.length));
}

function getSkillCatalog(
  pi: ExtensionAPI,
): Array<{ name: string; filePath: string; description?: string }> {
  return pi
    .getCommands()
    .filter(
      (c) =>
        c.source === "skill" &&
        c.name.startsWith(SKILL_CMD_PREFIX) &&
        c.path,
    )
    .map((c) => ({
      name: c.name.slice(SKILL_CMD_PREFIX.length),
      filePath: c.path!,
      description: c.description,
    }));
}
