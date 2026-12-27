// Which of a plugin's parts a view id shows, and waiting for one that
// registers late.

import { createElement, type ComponentType } from "react";

type AnyComponent = ComponentType<Record<string, unknown>>;

interface PluginApp {
  registerTab: (
    id: string,
    component: AnyComponent,
    ...rest: unknown[]
  ) => unknown;
  registerPanel: (
    id: string,
    component: AnyComponent,
    ...rest: unknown[]
  ) => unknown;
}

/**
 * Some plugins use one id for a sidebar panel and for the tab it opens, like
 * a room list and a room. The frame host only knows the tab, which has
 * nothing to show without its data, so the panel is drawn until there is some.
 */
export function withPanels<T extends PluginApp>(app: T): T {
  const panels = new Map<string, AnyComponent>();
  const own: PluginApp = {
    registerPanel(id, component, ...rest) {
      panels.set(id, component);
      return app.registerPanel(id, component, ...rest);
    },
    registerTab(id, component, ...rest) {
      const PanelOrTab: AnyComponent = (props) => {
        const Panel = panels.get(id);
        const data = (props.tab as { data?: unknown } | undefined)?.data;
        return Panel && !data
          ? createElement(Panel, {
              active: true,
              shell: props.shell,
              setEditing: () => {},
              placement: "left",
            })
          : createElement(component, props);
      };
      return app.registerTab(id, PanelOrTab, ...rest);
    },
  };
  return Object.assign(Object.create(app), own) as T;
}

/**
 * Waits for a view that a plugin adds only after its server answered. Says
 * whether it was there at once, came later or never did.
 */
export async function waitForView(
  has: () => boolean,
  { timeoutMs = 5000, stepMs = 100 } = {},
): Promise<"there" | "late" | "missing"> {
  if (has()) return "there";
  for (let waited = 0; waited < timeoutMs; waited += stepMs) {
    await new Promise((resolve) => setTimeout(resolve, stepMs));
    if (has()) return "late";
  }
  return "missing";
}
