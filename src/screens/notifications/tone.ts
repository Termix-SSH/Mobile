import type { ListRowTone } from "@/ui";

const TONE: Record<string, ListRowTone> = {
  critical: "error",
  error: "error",
  warning: "warn",
  success: "ok",
  info: "accent",
};

/** The mark of an alert, by how bad it is. */
export const alertTone = (severity: string): ListRowTone =>
  TONE[severity] ?? "off";
