import { Component } from "react";

// Reaches the screens behind a tap in showcase builds. It finds the button by
// its label in what React has drawn and calls its handler, so no screen needs
// code of its own for a preview shot.

/** The parts of React's own tree this reads. */
export interface Drawn {
  child: Drawn | null;
  sibling: Drawn | null;
  return: Drawn | null;
  memoizedProps: Record<string, unknown> | string | null;
  stateNode: unknown;
}

/** Everything under a node, in the order it is on screen. */
function* walk(node: Drawn | null): Generator<Drawn> {
  for (let at = node; at; at = at.sibling) {
    yield at;
    yield* walk(at.child);
  }
}

function props(node: Drawn): Record<string, unknown> {
  const p = node.memoizedProps;
  return p && typeof p === "object" ? p : {};
}

function says(node: Drawn, label: string): boolean {
  if (props(node).accessibilityLabel === label) return true;
  for (const under of walk(node.child)) {
    const text = props(under).children ?? under.memoizedProps;
    if (text === label) return true;
  }
  return false;
}

/**
 * The last thing with this label that has the handler. A sheet or a page on
 * top is drawn after what it covers, so the last one is the one in front.
 */
export function findDrawn(
  top: Drawn | null,
  label: string,
  handler: "onPress" | "onChangeText",
): { run: (value: unknown) => void; node: Drawn } | null {
  let found: ReturnType<typeof findDrawn> = null;
  for (const node of walk(top)) {
    const p = props(node);
    if (typeof p[handler] !== "function" || p.disabled) continue;
    const match =
      handler === "onChangeText"
        ? p.accessibilityLabel === label || p.placeholder === label
        : says(node, label);
    if (match) found = { run: p[handler] as (value: unknown) => void, node };
  }
  return found;
}

/** The scroll view in front. Rows that scroll sideways do not count. */
export function findScroller(
  top: Drawn | null,
): { scrollToEnd(o: { animated: boolean }): void } | null {
  let found = null;
  for (const node of walk(top)) {
    const at = node.stateNode as { scrollToEnd?: unknown } | null;
    if (typeof at?.scrollToEnd === "function" && !props(node).horizontal) {
      found = at;
    }
  }
  return found as ReturnType<typeof findScroller>;
}

let self: Component | null = null;

/** Draws nothing. It is the way into the tree, anywhere in the app. */
export class TapRoot extends Component {
  componentDidMount() {
    self = this;
  }
  componentWillUnmount() {
    self = null;
  }
  render() {
    return null;
  }
}

function top(): Drawn | null {
  let node = (self as unknown as { _reactInternals?: Drawn } | null)
    ?._reactInternals;
  while (node?.return) node = node.return;
  // The root keeps the tree that is on screen now.
  return (node?.stateNode as { current?: Drawn } | null)?.current ?? null;
}

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
type Measure = (
  node: unknown,
  done: (...frame: [number, number, number, number, number, number]) => void,
) => void;

/** The middle of what was found, so a menu opens where a finger would be. */
async function middleOf(found: Drawn): Promise<{ x: number; y: number }> {
  const measure = (
    globalThis as { nativeFabricUIManager?: { measure?: Measure } }
  ).nativeFabricUIManager?.measure;
  for (const node of walk(found.child)) {
    const native = (node.stateNode as { node?: unknown } | null)?.node;
    if (!native || !measure) continue;
    return new Promise((resolve) =>
      measure(native, (_x, _y, width, height, pageX, pageY) =>
        resolve({ x: pageX + width / 2, y: pageY + height / 2 }),
      ),
    );
  }
  return { x: 0, y: 0 };
}

async function pressEvent(found: Drawn) {
  const { x, y } = await middleOf(found);
  return {
    nativeEvent: { pageX: x, pageY: y },
    stopPropagation() {},
    preventDefault() {},
  };
}

async function until<T>(find: () => T | null, what: string): Promise<T> {
  for (let waited = 0; waited < 10_000; waited += 200) {
    const found = find();
    if (found) return found;
    await pause(200);
  }
  throw new Error(`Nothing to tap: ${what}`);
}

/** Taps the button with this label, once it is there. */
export async function tap(label: string): Promise<void> {
  const { run, node } = await until(
    () => findDrawn(top(), label, "onPress"),
    label,
  );
  run(await pressEvent(node));
  await pause(600);
}

/** Types into the field with this label or placeholder. */
export async function fill(label: string, text: string): Promise<void> {
  (await until(() => findDrawn(top(), label, "onChangeText"), label)).run(text);
  await pause(200);
}

/** Scrolls what is in front to its end. */
export async function scrollDown(): Promise<void> {
  (await until(() => findScroller(top()), "a list")).scrollToEnd({
    animated: false,
  });
  await pause(400);
}
