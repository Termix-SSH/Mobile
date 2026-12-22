import { useEffect } from "react";
import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { SessionStage } from "@/screens/sessions/SessionStage";

jest.mock("@/core/accounts/session", () => ({
  SessionAccountProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
jest.mock("@/screens/sessions/CompanionPane", () => {
  const { Text } = require("react-native");
  return { CompanionPane: () => <Text>companion</Text> };
});

const sessions = ["a", "b"].map((id) => ({ id, accountId: "local" }));
const log: string[] = [];

function Tab({ id }: { id: string }) {
  useEffect(() => {
    log.push(`mount ${id}`);
    return () => {
      log.push(`unmount ${id}`);
    };
  }, [id]);
  return <Text>{id}</Text>;
}

const stage = (companionFor: Record<string, string>) => (
  <SessionStage
    sessions={sessions as any}
    activeSessionId="a"
    activeSession={sessions[0] as any}
    split={
      {
        canSplit: true,
        partnerId: null,
        splitRatio: null,
        splitOnFoldWanted: false,
        stageRef: { current: null },
        stageWidth: 800,
        stageX: null,
      } as any
    }
    companions={
      {
        companionFor,
        companionsOf: () => [{ id: "files" }],
        toggleCompanion: jest.fn(),
      } as any
    }
    win={{ width: 1024, fold: null } as any}
    onPartnerTouch={jest.fn()}
    renderSession={(session) => <Tab id={session.id} />}
  />
);

test("opening and closing a side panel never remounts a tab", async () => {
  const view = await render(stage({}));
  await view.rerender(stage({ a: "files" }));
  expect(screen.getByText("companion")).toBeTruthy();
  await view.rerender(stage({}));
  expect(screen.queryByText("companion")).toBeNull();
  expect(log).toEqual(["mount a", "mount b"]);
});
