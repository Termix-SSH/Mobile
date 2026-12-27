import { dateTime } from "@/utils/date-time";

test("a date shows its time without seconds", () => {
  const text = dateTime(new Date(2026, 11, 22, 9, 41, 37));
  expect(text).toMatch(/2026/);
  expect(text).toMatch(/9:41/);
  expect(text).not.toMatch(/37/);
});

test("a bad date shows nothing", () => {
  expect(dateTime("nope")).toBe("");
});
