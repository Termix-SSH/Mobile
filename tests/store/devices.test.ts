import { findScenario, GALLERY_COUNT } from "@/showcase/scenarios";
import {
  CAPTURES,
  PREVIEW,
  SOURCES,
  capturesFor,
  previewCaptures,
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

test("preview shoots every scenario in dark and light, on a phone and a tablet each", () => {
  expect(PREVIEW.filter((id) => !findScenario(id))).toEqual([]);
  expect(PREVIEW.filter((id) => id.startsWith("gallery-"))).toHaveLength(
    GALLERY_COUNT,
  );
  expect(previewCaptures()).toHaveLength(PREVIEW.length * 2);
  expect(previewCaptures()[1]).toEqual({
    id: "home-light",
    scenario: "home",
    theme: "light",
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
