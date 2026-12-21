import { parsePluginNotes } from "@/core/api/modules/pluginRegistry";

test("keeps notices and developers whose copy can take over", () => {
  expect(
    parsePluginNotes({
      plugins: [
        { id: "a", notice: " Known problem ", adoption: null },
        { id: "b", adoption: { developer: "Sam", version: "2.0.0" } },
        // Nothing to switch to yet, and already switched.
        { id: "c", adoption: { developer: "Kim", version: null } },
        {
          id: "d",
          adoption: { developer: "Lee", version: "1.0.0", active: true },
        },
        { id: "e", notice: "" },
        null,
      ],
    }),
  ).toEqual({ a: { notice: "Known problem" }, b: { newMaintainer: "Sam" } });
  expect(parsePluginNotes(undefined)).toEqual({});
});
