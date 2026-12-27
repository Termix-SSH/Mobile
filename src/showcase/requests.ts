/** Things a scenario asks a screen for that a person would tap. */
export interface ShowcaseRequests {
  /** Puts a tab next to the one in front. */
  split: string | null;
  /** Opens the menu of a tab. */
  menu: string;
  /** Opens a list over the terminal in front, like "snippets". */
  sideList: string;
  /** Opens a file of the folder on show, by name. */
  openFile: string;
  /** Puts Home in its edit mode. */
  editHome: null;
  /** Draws a screen over the app that something outside it opens. */
  cover: "welcome" | "lock" | "update" | "share";
}

type Listener = (value: never) => void;

const listeners = new Map<keyof ShowcaseRequests, Set<Listener>>();

export function onShowcaseRequest<K extends keyof ShowcaseRequests>(
  kind: K,
  listener: (value: ShowcaseRequests[K]) => void,
): () => void {
  const set = listeners.get(kind) ?? new Set();
  listeners.set(kind, set.add(listener as Listener));
  return () => {
    set.delete(listener as Listener);
  };
}

export function requestShowcase<K extends keyof ShowcaseRequests>(
  kind: K,
  value: ShowcaseRequests[K],
) {
  listeners.get(kind)?.forEach((l) => l(value as never));
}
