import type * as Guac from "guacamole-common-js";
import type { RecordedInstruction } from "./instructions";
import type { Frame } from "./frames";
import type { SavedScreen, Stage } from "./playback";

/** The app puts its own copy of guacamole-common-js on the page first. */
declare const Guacamole: typeof Guac;

/** Not in the published types. */
interface ClientState {
  layers: Record<string, { url?: string }>;
}
interface SavingClient {
  exportState(done: (state: ClientState) => void): void;
  importState(state: ClientState, done: () => void): void;
}

const MAX_WAITING_FRAMES = 60;
/** One picture that never loads must not hold up the rest. */
const SETTLE_MS = 5000;

/** Messages for a live client that end the session or make noise. */
const LEFT_OUT = new Set(["disconnect", "error", "audio", "required", "nop"]);

interface Screen {
  client: Guac.Client;
  tunnel: Guac.Tunnel;
  element: HTMLElement;
  /** Synced frames whose pictures are still loading. */
  waiting: number;
}

const within = (work: Promise<void>, ms: number) => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    work,
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, ms);
    }),
  ]).finally(() => clearTimeout(timer));
};

/** Draws a remote desktop recording, scaled to the room there is. */
export class DesktopStage implements Stage<RecordedInstruction[]> {
  readonly saveEvery = 16 * 1024 * 1024;
  /** The recording changed its size. */
  onResize: () => void = () => {};
  private screen: Screen;
  /** Stays in view until the new screen has something to show. */
  private old: Screen | null = null;
  private room: { width: number; height: number; larger: boolean } | null =
    null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly onUnsupported: () => void,
  ) {
    this.screen = this.open();
    parent.append(this.screen.element);
  }

  get width(): number {
    return this.screen.client.getDisplay().getWidth();
  }

  get height(): number {
    return this.screen.client.getDisplay().getHeight();
  }

  apply({ data }: Frame<RecordedInstruction[]>): void {
    const { screen } = this;
    for (const { opcode, args } of data) {
      if (LEFT_OUT.has(opcode)) continue;
      screen.tunnel.oninstruction?.(opcode, args);
    }
    screen.waiting++;
    screen.client.getDisplay().flush(() => screen.waiting--);
  }

  busy(): boolean {
    return this.screen.waiting > MAX_WAITING_FRAMES;
  }

  async settle(): Promise<void> {
    const { screen } = this;
    await within(
      new Promise((resolve) => screen.client.getDisplay().flush(resolve)),
      SETTLE_MS,
    );
    this.showNew();
  }

  reset(): void {
    this.showNew();
    this.old = this.screen;
    this.screen = this.open();
  }

  async save(): Promise<SavedScreen | null> {
    const { screen } = this;
    const state = await new Promise<ClientState>((resolve) =>
      (screen.client as unknown as SavingClient).exportState(resolve),
    );
    const size = Object.values(state.layers).reduce(
      (sum, layer) => sum + (layer.url?.length ?? 0) * 2,
      0,
    );
    return { size, state };
  }

  load(state: unknown): Promise<void> {
    this.reset();
    const { client } = this.screen;
    return within(
      new Promise((resolve) =>
        (client as unknown as SavingClient).importState(
          state as ClientState,
          resolve,
        ),
      ),
      SETTLE_MS,
    );
  }

  destroy(): void {
    this.showNew();
    this.close(this.screen);
  }

  fit(width: number, height: number, larger: boolean): void {
    this.room = { width, height, larger };
    if (!this.width || !this.height || width <= 0 || height <= 0) return;
    const scale = Math.min(width / this.width, height / this.height);
    this.screen.client.getDisplay().scale(larger ? scale : Math.min(scale, 1));
  }

  private open(): Screen {
    // The base class connects to nothing and sends nothing.
    const tunnel = new (Guacamole.Tunnel as unknown as new () => Guac.Tunnel)();
    const client = new Guacamole.Client(tunnel);
    const display = client.getDisplay();
    const screen: Screen = {
      client,
      tunnel,
      element: display.getElement(),
      waiting: 0,
    };
    // Only RustDesk sends video, in a form this page can't decode.
    client.onvideo = () => {
      this.onUnsupported();
      return null;
    };
    display.onresize = () => {
      if (screen !== this.screen) return;
      if (this.room)
        this.fit(this.room.width, this.room.height, this.room.larger);
      this.onResize();
    };
    client.connect();
    return screen;
  }

  private close({ client, element }: Screen): void {
    client.disconnect();
    element.remove();
  }

  private showNew(): void {
    if (!this.old) return;
    this.parent.append(this.screen.element);
    this.close(this.old);
    this.old = null;
  }
}
