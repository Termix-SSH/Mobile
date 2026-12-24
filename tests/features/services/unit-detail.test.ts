import { propValue } from "@/features/services/UnitDetailView";

test("what systemd has not set is left out", () => {
  expect(propValue("NRestarts", "[not set]")).toBeNull();
  expect(propValue("MainPID", "0")).toBeNull();
  expect(propValue("MemoryCurrent", String(2 ** 64))).toBeNull();
  expect(propValue("MemoryCurrent", "1048576")).toBe("1.0 MB");
});
