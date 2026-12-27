import { useSyncExternalStore } from "react";

/** What one tab's file transfers add up to. */
export interface TransferSum {
  active: number;
  failed: number;
  /** Bytes of the active ones. */
  done: number;
  total: number;
}

export interface TransferSource {
  /** The session tab that shows them. */
  sessionId: string;
  hostName: string;
  subscribe(listener: () => void): () => void;
  read(): TransferSum;
  /** Stops the ones still running. */
  cancel(): void;
  /** Forgets the finished and failed ones. */
  clear(): void;
}

export interface TransferEntry extends TransferSum {
  sessionId: string;
  hostName: string;
  cancel(): void;
  clear(): void;
}

/**
 * File transfers that run or failed, over every open tab. Each files tab
 * registers its own queue; the shell shows them in one line.
 */
export class TransferActivity {
  private sources = new Map<TransferSource, () => void>();
  private snapshot: TransferEntry[] = [];
  private listeners = new Set<() => void>();

  register(source: TransferSource): () => void {
    this.sources.set(source, source.subscribe(this.refresh));
    this.refresh();
    return () => {
      this.sources.get(source)?.();
      if (this.sources.delete(source)) this.refresh();
    };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  private refresh = () => {
    const next: TransferEntry[] = [];
    for (const [source] of this.sources) {
      const sum = source.read();
      if (!sum.active && !sum.failed) continue;
      next.push({
        ...sum,
        sessionId: source.sessionId,
        hostName: source.hostName,
        cancel: () => source.cancel(),
        clear: () => source.clear(),
      });
    }
    // Nothing before and nothing now: no reason to draw again.
    if (!next.length && !this.snapshot.length) return;
    this.snapshot = next;
    this.listeners.forEach((l) => l());
  };
}

export const transferActivity = new TransferActivity();

export function useTransferActivity(): TransferEntry[] {
  return useSyncExternalStore(
    transferActivity.subscribe,
    transferActivity.getSnapshot,
    transferActivity.getSnapshot,
  );
}

/** One total over every tab, or null when nothing runs or failed. */
export function sumTransfers(entries: TransferEntry[]): TransferSum | null {
  if (!entries.length) return null;
  const sum = { active: 0, failed: 0, done: 0, total: 0 };
  for (const e of entries) {
    sum.active += e.active;
    sum.failed += e.failed;
    sum.done += e.done;
    sum.total += e.total;
  }
  return sum;
}

/** Whole percent done, or null while no size is known. */
export function transferPercent(sum: TransferSum): number | null {
  if (!sum.active || sum.total <= 0) return null;
  return Math.min(100, Math.floor((sum.done / sum.total) * 100));
}
