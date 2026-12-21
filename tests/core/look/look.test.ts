import { accounts, LOCAL_ACCOUNT_ID } from "@/core/accounts";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getLookState,
  loadLook,
  refreshServerLook,
  resetLook,
  resolveLook,
  setAccentChoice,
  setThemeChoice,
  THEME_ACCENT,
} from "@/core/look/look-store";
import { readCachedLook, readServerLook } from "@/core/look/server-look";
import { BUILTIN_THEMES } from "@/constants/theme";
import { fakeServer, resetStorage } from "../../helpers/http";

const url = "https://termix.example";
const shown = (scheme = "dark") => resolveLook(getLookState(), scheme);

type Replies = { prefs?: unknown; look?: unknown } | Error;
let replies: Replies = {};

/** What the server answers on the two look routes. Undefined is a 404. */
function lookServer(next: Replies) {
  replies = next;
}

async function linkServer(serverUrl = url) {
  // A client keeps the adapter it was made with.
  fakeServer((req) => {
    if (replies instanceof Error) return replies;
    const data = req.url.endsWith("/user-preferences/look")
      ? replies.look
      : req.url.endsWith("/user-preferences")
        ? replies.prefs
        : undefined;
    return data === undefined ? { status: 404, data: {} } : { data };
  });
  const account = await accounts.add(serverUrl);
  await accounts.client(account.id)!.setToken("token");
  await accounts.setActive(account.id);
  return account;
}

beforeEach(async () => {
  await resetStorage();
  await accounts.init();
  await accounts.setActive(LOCAL_ACCOUNT_ID);
  for (const a of accounts.list())
    if (a.kind === "server") await accounts.remove(a.id);
  resetLook();
});

test("a new install follows the phone", async () => {
  await loadLook();
  expect(shown("light").id).toBe("light");
  expect(shown("dark").id).toBe("dark");
});

test("a theme and accent saved before 2.2 stay", async () => {
  await AsyncStorage.setItem("termix-theme", "dracula");
  await AsyncStorage.setItem("termix-accent", "#f59145");
  await loadLook();
  expect(shown().id).toBe("dracula");
  expect(shown().tokens.accent).toBe("#f59145");
});

test("the linked server's theme and accent apply", async () => {
  await linkServer();
  lookServer({
    prefs: { themeId: "nord", accentColor: "#a855f7" },
    look: { themeId: "nord", themes: [], defaults: {} },
  });
  await refreshServerLook();
  expect(shown().id).toBe("nord");
  expect(shown().tokens.accent).toBe("#a855f7");
});

test("a pick on the phone wins, and clearing it follows the server", async () => {
  await linkServer();
  lookServer({ prefs: { themeId: "nord", accentColor: "#a855f7" }, look: {} });
  await setThemeChoice("gruvbox");
  await setAccentChoice("#e5484d");
  await refreshServerLook();
  expect(shown().id).toBe("gruvbox");
  expect(shown().tokens.accent).toBe("#e5484d");

  await setAccentChoice(THEME_ACCENT);
  expect(shown().tokens.accent).toBe(BUILTIN_THEMES.gruvbox.tokens.accent);

  await setThemeChoice(null);
  await setAccentChoice(null);
  expect(shown().id).toBe("nord");
  expect(shown().tokens.accent).toBe("#a855f7");
  expect(await AsyncStorage.getItem("termix-theme")).toBeNull();
});

test("the last look is there on an offline start", async () => {
  await linkServer();
  lookServer({ prefs: { themeId: "nord" }, look: {} });
  await refreshServerLook();
  resetLook();
  lookServer(new Error("Network Error"));
  await loadLook();
  expect(shown().id).toBe("nord");
  await refreshServerLook();
  expect(shown().id).toBe("nord");
});

test("an older server without the routes changes nothing", async () => {
  await linkServer();
  lookServer({});
  await refreshServerLook();
  expect(getLookState().server).toBeNull();
  expect(shown("light").id).toBe("light");
});

test("another account shows its own server's look", async () => {
  await linkServer();
  lookServer({ prefs: { themeId: "nord" }, look: {} });
  await refreshServerLook();
  await accounts.setActive(LOCAL_ACCOUNT_ID);
  await new Promise((r) => setTimeout(r, 20));
  expect(getLookState().server).toBeNull();
});

test("a wrong accent is not saved", async () => {
  await setAccentChoice("red");
  expect(getLookState().accent).toBeNull();
});

describe("readServerLook", () => {
  const own = {
    format: 1,
    name: "Mine",
    base: "light",
    tokens: { content: "#fffff0" },
  };

  test("the user's own theme file is cleaned and used", () => {
    const look = readServerLook({ themeId: "own" }, { own });
    expect(look.theme).toBe("light");
    expect(look.file?.tokens).toEqual({ content: "#fffff0" });
  });

  test("a file from a newer server falls back to its base", () => {
    const look = readServerLook(
      { themeId: "own" },
      { own: { ...own, format: 99 } },
    );
    expect(look).toEqual({ theme: "light", accent: null });
  });

  test("an admin's theme is found by id", () => {
    const look = readServerLook(
      {},
      {
        themes: [{ id: "server-1", theme: own }],
        defaults: { theme: "server-1" },
      },
    );
    expect(look.file?.name).toBe("Mine");
  });

  test("a gone theme is System, and a profile kept on one device is skipped", () => {
    expect(readServerLook({ themeId: "server-9" }, {}).theme).toBe("system");
    expect(
      readServerLook(
        { storageMode: "local", themeId: "nord", accentColor: "#a855f7" },
        { defaults: { theme: "dracula" } },
      ),
    ).toEqual({ theme: "dracula", accent: null });
    expect(readServerLook(null, "junk").theme).toBe("system");
  });

  test("a saved look is checked again", () => {
    expect(readCachedLook({ theme: "gone" })).toBeNull();
    expect(readCachedLook(null)).toBeNull();
    expect(
      readCachedLook({ theme: "light", accent: "red", file: own }),
    ).toMatchObject({ theme: "light", accent: null, file: { name: "Mine" } });
  });
});
