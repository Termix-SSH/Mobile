import type { DockerContainer } from "@/types";
import { t } from "@/i18n";

export function isRunning(c: DockerContainer): boolean {
  return /^up|running/i.test(c.state || c.status || "");
}

export function cleanName(name: string): string {
  return name.startsWith("/") ? name.slice(1) : name;
}

/** The state on a badge. Docker's rarer words (created, restarting) stay as they are. */
export function stateLabel(c: DockerContainer): string {
  if (isRunning(c)) return t("docker.stacksView.running");
  const state = (c.state || "").toLowerCase();
  if (!state || state === "exited") return t("docker.stacksView.stopped");
  if (state === "paused") return t("docker.stacksView.paused");
  return state;
}
