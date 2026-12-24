import { useEffect } from "react";
import { router, useGlobalSearchParams, usePathname } from "expo-router";
import { tabAt, tabHref, type TabName } from "./tabs";

type Params = ReturnType<typeof useGlobalSearchParams>;

let lastTab: TabName = "home";
let lastPage: { pathname: string; params: Params } | null = null;

function remember(pathname: string, params: Params) {
  const tab = tabAt(pathname);
  if (tab) {
    lastTab = tab;
    lastPage = null;
  } else if (pathname.startsWith("/tabs/")) {
    lastPage = { pathname, params };
  }
}

/** Notes the page on screen, so openLastPage can go back to it. */
export function useRememberPage() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  useEffect(() => remember(pathname, params), [pathname, params]);
}

/**
 * Android starts the window over when it moves to a split screen or another
 * display, while the app keeps running. This opens the page it was on. A fresh
 * start has none and opens Home.
 */
export function openLastPage() {
  const page = lastPage;
  router.replace(tabHref(lastTab) as never);
  if (page) router.push(page as never);
}
