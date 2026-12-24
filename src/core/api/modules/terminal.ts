import type { AccountClient } from "../AccountClient";

export function createTerminalApi(c: AccountClient) {
  /** Per-host shell command history (deduped, newest first, max 500). */
  async function getCommandHistory(hostId: number): Promise<string[]> {
    if (!c.isPluginEnabled("ssh-terminal")) return [];
    try {
      const response = await c.http.auth.get(
        `/terminal/command_history/${hostId}`,
      );
      const data = response.data;
      if (Array.isArray(data)) {
        return data
          .map((row: any) => (typeof row === "string" ? row : row?.command))
          .filter((c: unknown): c is string => typeof c === "string");
      }
      return [];
    } catch {
      return [];
    }
  }

  async function saveCommandToHistory(
    hostId: number,
    command: string,
  ): Promise<{ saved: boolean }> {
    try {
      const { data } = await c.http.auth.post("/terminal/command_history", {
        hostId,
        command,
      });
      return { saved: data?.saved !== false };
    } catch {
      // History is best-effort; never block the terminal on it.
      return { saved: true };
    }
  }

  async function deleteCommandFromHistory(
    hostId: number,
    command: string,
  ): Promise<void> {
    try {
      await c.http.auth.post("/terminal/command_history/delete", {
        hostId,
        command,
      });
    } catch {
      // Best-effort.
    }
  }

  async function clearCommandHistory(hostId: number): Promise<void> {
    try {
      await c.http.auth.delete(`/terminal/command_history/${hostId}`);
    } catch {
      // Best-effort.
    }
  }

  return {
    getCommandHistory,
    saveCommandToHistory,
    deleteCommandFromHistory,
    clearCommandHistory,
  };
}

export type TerminalApi = ReturnType<typeof createTerminalApi>;
