import { createElement, type ComponentType } from "react";
import { waitForView, withPanels } from "../../../scripts/plugin-host/views";

const Room = () => null;
const RoomList = () => null;

function setup(register: (app: any) => void) {
  const tabs = new Map<string, ComponentType<any>>();
  const app = {
    registerTab: jest.fn((id: string, component: ComponentType<any>) =>
      tabs.set(id, component),
    ),
    registerPanel: jest.fn(),
    api: { get: () => "answer" },
  };
  const wrapped = withPanels(app);
  register(wrapped);
  const draw = (id: string, props: object) =>
    (tabs.get(id) as (p: object) => ReturnType<typeof createElement>)(props);
  return { app, wrapped, draw };
}

test("a tab that shares its id with a panel shows the panel until it has data", () => {
  const { app, draw } = setup((a) => {
    a.registerTab("collab", Room, { hostless: true });
    a.registerPanel("collab", RoomList);
  });
  expect(app.registerTab.mock.calls[0]).toContainEqual({ hostless: true });
  expect(app.registerPanel).toHaveBeenCalledWith("collab", RoomList);
  const shell = {};
  const list = draw("collab", { tab: {}, shell });
  expect(list.type).toBe(RoomList);
  expect(list.props).toMatchObject({ active: true, shell });
  const room = draw("collab", { tab: { data: { roomId: 1 } }, shell });
  expect(room.type).toBe(Room);
});

test("other tabs and the rest of the app object stay as they are", () => {
  const { wrapped, draw } = setup((a) => a.registerTab("dns", Room));
  expect(draw("dns", { tab: {} }).type).toBe(Room);
  expect(wrapped.api.get()).toBe("answer");
});

test("a view may register late, but not forever", async () => {
  let calls = 0;
  const fast = { timeoutMs: 20, stepMs: 1 };
  expect(await waitForView(() => true, fast)).toBe("there");
  expect(await waitForView(() => ++calls > 3, fast)).toBe("late");
  expect(await waitForView(() => false, fast)).toBe("missing");
});
