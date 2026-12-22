export const errorText = (e: unknown, fallback: string) =>
  e instanceof Error && e.message ? e.message : fallback;

/** The tone of a unit's active state. */
export function stateTone(active: string): "ok" | "error" | "neutral" {
  if (active === "active") return "ok";
  if (active === "failed") return "error";
  return "neutral";
}
