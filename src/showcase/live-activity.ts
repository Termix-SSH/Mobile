import { transferActivity } from "@/core/transfers";
import type { ActivityContent } from "@/core/sessions/live-activity";
import { liveActivityNow } from "@/modules/termix-widgets";
import { openTab } from "@/screens/shell/navigate";
import { DOCKER_HOST, MAIN_HOST } from "./seed";
import type { Scenario } from "./scenarios";

const TIMEOUT_MS = 15_000;

/**
 * iPhone: opens sessions, copies files and closes everything, and each time
 * reads back what iOS has on the lock screen. Then opens them again for the
 * shot.
 */
export const LIVE_ACTIVITY: Scenario = {
  id: "live-activity",
  async setup(ctl) {
    const until = async (
      what: string,
      ok: (now: ActivityContent | null) => boolean,
    ) => {
      const end = Date.now() + TIMEOUT_MS;
      let now = liveActivityNow() as ActivityContent | null;
      while (!ok(now)) {
        if (Date.now() > end) {
          throw new Error(
            `Live Activity never showed ${what}: ${JSON.stringify(now)}`,
          );
        }
        await ctl.wait(200);
        now = liveActivityNow() as ActivityContent | null;
      }
      ctl.mark(`activity-${what}`);
    };

    const open = async () => {
      await ctl.open(ctl.host(MAIN_HOST), "terminal");
      await ctl.open(ctl.host(DOCKER_HOST), "filemanager");
      let done = 42;
      let tell = () => {};
      const remove = transferActivity.register({
        sessionId: ctl.sessionIds().at(-1)!,
        hostName: DOCKER_HOST,
        subscribe: (listener) => {
          tell = listener;
          return () => {};
        },
        read: () => ({ active: 2, failed: 0, done, total: 100 }),
        cancel: () => {},
        clear: () => {},
      });
      return {
        remove,
        progress: (next: number) => {
          done = next;
          tell();
        },
      };
    };

    await until("nothing", (now) => !now);
    const files = await open();
    await until("two-hosts", (now) => now?.rows.length === 2);
    await until("progress", (now) => now?.transfer?.percent === 42);
    files.progress(64);
    await until("more-progress", (now) => now?.transfer?.percent === 64);
    files.remove();
    await until("no-transfer", (now) => !!now && !now.transfer);
    ctl.closeAll();
    await until("the-end", (now) => !now);

    await open();
    await until("it-again", (now) => now?.rows.length === 2);
    openTab("/(tabs)/hosts");
  },
};
