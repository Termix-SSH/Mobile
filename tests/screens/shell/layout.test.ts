import { bottomBarHeight, shellLayout } from "@/screens/shell/layout";
import { windowInfo } from "@/utils/window-class";

test("phones keep the tabs at the bottom", () => {
  expect(shellLayout(windowInfo(390, 844))).toMatchObject({
    nav: "bottom",
    onEveryPage: false,
    navWidth: 0,
    fitsSidebar: false,
    fullScreenSessions: true,
    laptop: false,
  });
});

test("a phone held sideways gets the rail but no sidebar", () => {
  const win = windowInfo(852, 393);
  expect(shellLayout(win)).toMatchObject({
    nav: "rail",
    railSide: "left",
    onEveryPage: false,
    fitsSidebar: false,
    fullScreenSessions: true,
  });
  expect(bottomBarHeight(win)).toBeLessThan(
    bottomBarHeight(windowInfo(390, 844)),
  );
});

test("a tablet has the sidebar beside every page", () => {
  for (const win of [windowInfo(744, 1133), windowInfo(1180, 820)]) {
    expect(shellLayout(win)).toMatchObject({
      nav: "sidebar",
      onEveryPage: true,
      navWidth: 250,
      bookFold: null,
      fullScreenSessions: false,
    });
  }
});

test("hiding the sidebar leaves the rail", () => {
  expect(shellLayout(windowInfo(1180, 820), true)).toMatchObject({
    nav: "rail",
    onEveryPage: true,
    navWidth: 68,
    fitsSidebar: true,
  });
});

// iPhone Duo inner screen in points: 951 x 669 open like a book.
const book = (active: boolean) => [
  { x: 475.5, y: 0, width: active ? 18 : 0, height: 669, active },
];
const laptop = (active: boolean) => [
  { x: 0, y: 475.5, width: 669, height: active ? 18 : 0, active },
];

test("bent like a book the sidebar ends at the crease, flat it does not", () => {
  const bent = shellLayout(windowInfo(951, 669, book(true)));
  expect(bent.nav).toBe("sidebar");
  expect(bent.bookFold?.end).toBeGreaterThanOrEqual(493.5);
  expect(bent.laptop).toBe(false);
  expect(shellLayout(windowInfo(951, 669, book(false))).bookFold).toBeNull();
  // The rail is too narrow to reach the crease.
  expect(
    shellLayout(windowInfo(951, 669, book(true)), true).bookFold,
  ).toBeNull();
});

test("a fold too far to one side keeps the normal width", () => {
  const folds = [{ x: 200, y: 0, width: 0, height: 841, active: true }];
  const l = shellLayout(windowInfo(673, 841, folds));
  expect(l.nav).toBe("sidebar");
  expect(l.bookFold).toBeNull();
});

test("laptop mode only while bent with the crease across", () => {
  expect(shellLayout(windowInfo(669, 951, laptop(true))).laptop).toBe(true);
  expect(shellLayout(windowInfo(669, 951, laptop(false))).laptop).toBe(false);
});

// iPhone Duo outer display: compact, with the system bar column on the right.
test("a Duo bar column takes the tabs instead of the bottom bar", () => {
  expect(shellLayout(windowInfo(466, 678, [], "right"))).toMatchObject({
    nav: "rail",
    railSide: "right",
    railInBar: true,
    onEveryPage: true,
    navWidth: 0,
    fullScreenSessions: true,
    tabsInSessions: true,
  });
});

test("an open Duo has the sidebar on the left, and the rail in its bar column", () => {
  const win = windowInfo(951, 669, book(true), "right");
  expect(shellLayout(win)).toMatchObject({
    nav: "sidebar",
    railSide: "left",
    railInBar: false,
  });
  expect(shellLayout(win, true)).toMatchObject({
    nav: "rail",
    railSide: "right",
    railInBar: true,
  });
});
