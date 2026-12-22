import {
  sumTransfers,
  TransferActivity,
  transferPercent,
} from "@/core/transfers";

function source(sessionId: string) {
  let changed = () => {};
  let sum = { active: 0, failed: 0, done: 0, total: 0 };
  return {
    sessionId,
    hostName: "web",
    subscribe: (l: () => void) => {
      changed = l;
      return () => {
        changed = () => {};
      };
    },
    read: () => sum,
    cancel: jest.fn(),
    clear: jest.fn(),
    set(next: Partial<typeof sum>) {
      sum = { active: 0, failed: 0, done: 0, total: 0, ...next };
      changed();
    },
  };
}

test("a tab shows only while a transfer runs or failed", () => {
  const activity = new TransferActivity();
  const files = source("s1");
  const heard = jest.fn();
  activity.subscribe(heard);
  const stop = activity.register(files);
  expect(activity.getSnapshot()).toEqual([]);
  expect(heard).not.toHaveBeenCalled();

  files.set({ active: 2, done: 5, total: 10 });
  expect(activity.getSnapshot()).toHaveLength(1);
  files.set({ failed: 1 });
  expect(activity.getSnapshot()[0]).toMatchObject({ failed: 1, active: 0 });
  files.set({});
  expect(activity.getSnapshot()).toEqual([]);

  files.set({ active: 1 });
  stop();
  expect(activity.getSnapshot()).toEqual([]);
});

test("tabs add up to one line", () => {
  const activity = new TransferActivity();
  const [a, b] = [source("s1"), source("s2")];
  activity.register(a);
  activity.register(b);
  a.set({ active: 1, done: 10, total: 100 });
  b.set({ active: 2, failed: 1, done: 40, total: 100 });
  const sum = sumTransfers(activity.getSnapshot())!;
  expect(sum).toEqual({ active: 3, failed: 1, done: 50, total: 200 });
  expect(transferPercent(sum)).toBe(25);
  activity.getSnapshot()[1].cancel();
  expect(b.cancel).toHaveBeenCalled();
});

test("no percent without a size, or when nothing runs", () => {
  expect(sumTransfers([])).toBeNull();
  const none = { active: 0, failed: 1, done: 0, total: 0 };
  expect(transferPercent(none)).toBeNull();
  expect(transferPercent({ ...none, active: 1 })).toBeNull();
});
