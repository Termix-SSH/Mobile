const config = require("../../app.json").expo;
const { setTextStyle } = require("../../plugins/withTextMeasure");

const theme = () => ({
  resources: {
    style: [
      {
        $: { name: "AppTheme", parent: "Theme.AppCompat.DayNight.NoActionBar" },
        item: [{ $: { name: "colorPrimary" }, _: "#000000" }],
      },
    ],
  },
});

test("the plugin is registered", () => {
  expect(config.plugins).toContain("./plugins/withTextMeasure.js");
});

test("text views in the app theme break lines as React Native measured them", () => {
  // Twice, since a prebuild can run over its own output.
  const { style } = setTextStyle(setTextStyle(theme())).resources;
  expect(style).toHaveLength(2);
  const app = style.find((s: any) => s.$.name === "AppTheme");
  expect(app.item.map((i: any) => [i.$.name, i._])).toEqual([
    ["colorPrimary", "#000000"],
    ["android:textViewStyle", "@style/TermixTextView"],
  ]);
  const text = style.find((s: any) => s.$.name === "TermixTextView");
  expect(text.item).toHaveLength(1);
  expect(text.item[0]).toMatchObject({
    $: { name: "android:useBoundsForWidth", "tools:targetApi": "35" },
    _: "false",
  });
});
