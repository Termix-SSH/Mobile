import { fireEvent, render, screen } from "@testing-library/react-native";
import { AgentKeySheet } from "@/features/terminal/AgentKeySheet";
import { showToast } from "@/utils/toast";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("@/utils/toast", () => ({ showToast: { info: jest.fn() } }));

const question = {
  id: "q1",
  seconds: 60,
  fingerprint: "SHA256:abc",
  keyName: "work",
  purpose: { kind: "login" as const, username: "root", hostKey: "SHA256:def" },
};

test("says which key, what for and how long, and sends the choice", async () => {
  const onAnswer = jest.fn();
  await render(
    <AgentKeySheet
      question={question}
      hostName="nas"
      isVisible
      onAnswer={onAnswer}
    />,
  );
  expect(
    screen.getByText("nas wants to sign with the key you forwarded to it."),
  ).toBeTruthy();
  expect(screen.getByText("work")).toBeTruthy();
  expect(screen.getByText("SHA256:abc")).toBeTruthy();
  expect(screen.getByText("Signing in as root on another server")).toBeTruthy();
  expect(screen.getByText("Key of that server: SHA256:def")).toBeTruthy();
  expect(
    screen.getByText("Refused without an answer in 60 seconds."),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Allow once"));
  await fireEvent.press(screen.getByText("Allow for this session"));
  await fireEvent.press(screen.getByText("Refuse"));
  expect(onAnswer.mock.calls).toEqual([
    ["q1", "once"],
    ["q1", "session"],
    ["q1", "refuse"],
  ]);
});

test("a hidden tab says where to answer, once, and shows nothing itself", async () => {
  const props = { question, hostName: "nas", onAnswer: jest.fn() };
  const { rerender } = await render(
    <AgentKeySheet {...props} isVisible={false} />,
  );
  expect(screen.queryByText("Allow once")).toBeNull();
  await rerender(<AgentKeySheet {...props} isVisible={false} hostName="nas" />);
  expect(showToast.info).toHaveBeenCalledTimes(1);
  await rerender(<AgentKeySheet {...props} isVisible />);
  expect(screen.getByText("Allow once")).toBeTruthy();
});
