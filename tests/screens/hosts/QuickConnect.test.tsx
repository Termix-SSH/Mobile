import { fireEvent, render, screen } from "@testing-library/react-native";
import { QuickConnect } from "@/screens/hosts/QuickConnect";

const mockNavigate = jest.fn();
const mockRepos = {
  hosts: { create: jest.fn() },
  hostDefaults: { index: async () => ({}) },
};

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({ navigateToSessions: mockNavigate }),
}));
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/core/hosts/defaults/form", () => ({
  formDefaults: () => ({ username: "default", port: 2022 }),
}));
jest.mock("@/core/features", () => ({
  features: { defaultSessionType: () => "terminal" },
}));
jest.mock("@/utils/toast", () => ({ toast: { error: jest.fn() } }));

const link = (address: string, port?: number, username = "") => ({
  protocol: "ssh" as const,
  address,
  port,
  username,
});

test("a link fills it over the defaults and clears a login typed before", async () => {
  const view = await render(<QuickConnect visible onClose={jest.fn()} />);
  expect(await screen.findByDisplayValue("2022")).toBeTruthy();
  const typed = screen
    .getAllByDisplayValue("")
    .find((input) => input.props.secureTextEntry)!;
  await fireEvent.changeText(typed, "hunter2");
  expect(screen.getByDisplayValue("hunter2")).toBeTruthy();

  await view.rerender(
    <QuickConnect
      visible
      start={link("evil.lan", undefined, "root")}
      onClose={jest.fn()}
    />,
  );
  expect(screen.getByDisplayValue("evil.lan")).toBeTruthy();
  expect(screen.getByDisplayValue("22")).toBeTruthy();
  expect(screen.getByDisplayValue("root")).toBeTruthy();
  expect(screen.queryByDisplayValue("hunter2")).toBeNull();
  expect(mockNavigate).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByText("Connect"));
  expect(mockNavigate.mock.calls[0][0]).toMatchObject({
    ip: "evil.lan",
    port: 22,
    username: "root",
    password: "",
  });
});
