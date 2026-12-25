import { isThemeId } from "@/constants/theme";
import { DEEP_SCENARIOS } from "@/showcase/deep-scenarios";
import { SCENARIOS } from "@/showcase/scenarios";
import {
  CAPTURES,
  PREVIEW,
  PREVIEW_IPHONE,
  PREVIEW_LOOKS,
  PREVIEW_WIDE,
  SOURCES,
  capturesFor,
  previewCaptures,
  wanted,
} from "../../store/devices";

test("the store shots stay as they are", () => {
  expect(CAPTURES.map((c) => c.id)).toEqual([
    "hosts",
    "terminal",
    "split",
    "files",
    "metrics",
    "docker",
    "snippets",
    "home",
    "themes-light",
    "themes-dracula",
    "themes-solarized",
  ]);
  expect(SOURCES.filter((s) => s.stills).map((s) => s.id)).toEqual([
    "android-phone",
    "android-tablet",
    "iphone-duo",
  ]);
  const phone = SOURCES.find((s) => s.id === "android-phone")!;
  expect(capturesFor(phone).map((c) => c.id)).not.toContain("split");
});

test("preview shoots every scenario there is", () => {
  const all = [...SCENARIOS, ...DEEP_SCENARIOS].map((s) => s.id);
  expect(new Set(all).size).toBe(all.length);
  expect([...PREVIEW].sort()).toEqual(all.sort());
  expect(PREVIEW_WIDE.filter((id) => !PREVIEW.includes(id))).toEqual([]);
});

test("preview shows each look on a phone and a tablet", () => {
  expect(PREVIEW_LOOKS.filter((look) => !isThemeId(look.theme))).toEqual([]);
  const by = (id: string) => previewCaptures(SOURCES.find((s) => s.id === id)!);
  expect(by("android-tablet")).toHaveLength(
    (PREVIEW.length - PREVIEW_IPHONE.length) * 4,
  );
  expect(by("android-phone")).toHaveLength(
    (PREVIEW.length - PREVIEW_WIDE.length - PREVIEW_IPHONE.length) * 4,
  );
  expect(by("iphone-duo")).toHaveLength(
    (PREVIEW.length - PREVIEW_IPHONE.length) * 2,
  );
  expect(by("iphone").map((c) => c.scenario)).toContain("live-activity");
  expect(by("android-phone")[2]).toEqual({
    id: "home-dracula",
    scenario: "home",
    theme: "dracula",
    accent: "4caf50",
  });
  const shot = SOURCES.filter((s) => s.preview);
  expect(shot.map((s) => `${s.platform} ${s.wide}`).sort()).toEqual([
    "android false",
    "android true",
    "ios false",
    // The iPad and the open Duo.
    "ios true",
    "ios true",
  ]);
});

test("a run can ask for shots, scenarios and themes", () => {
  const phone = SOURCES.find((s) => s.id === "android-phone")!;
  const ids = (only: string[]) =>
    previewCaptures(phone)
      .filter((c) => wanted(c, only))
      .map((c) => c.id);
  expect(ids([])).toHaveLength(previewCaptures(phone).length);
  expect(ids(["home"])).toHaveLength(4);
  expect(ids(["home", "tools", "dark"])).toEqual(["home-dark", "tools-dark"]);
  expect(ids(["home-light"])).toEqual(["home-light"]);
  expect(CAPTURES.filter((c) => wanted(c, ["hosts"]))).toHaveLength(4);
});
