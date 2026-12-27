import { fireEvent, render, screen } from "@testing-library/react-native";
import { SSHAuthDialog } from "@/screens/dialogs/SSHAuthDialog";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));

const base = {
  visible: true,
  reason: "auth_failed" as const,
  hostInfo: { ip: "10.0.0.1", port: 22, username: "admin" },
  onCancel: jest.fn(),
};

test("sends a password, or a key with its passphrase", async () => {
  const onSubmit = jest.fn();
  await render(<SSHAuthDialog {...base} onSubmit={onSubmit} />);
  await fireEvent.press(screen.getByText("Connect"));
  expect(onSubmit).not.toHaveBeenCalled();
  const field = (label: string) =>
    screen.getAllByLabelText(label).find((n) => n.props.onChangeText)!;
  await fireEvent.changeText(field("Password"), "secret");
  await fireEvent.press(screen.getByText("Connect"));
  expect(onSubmit).toHaveBeenLastCalledWith({ password: "secret" });

  await fireEvent.press(screen.getByRole("radio", { name: "SSH key" }));
  await fireEvent.changeText(field("SSH key"), "KEY");
  await fireEvent.changeText(
    screen.getByLabelText("Key passphrase (optional)"),
    "phrase",
  );
  await fireEvent.press(screen.getByText("Connect"));
  expect(onSubmit).toHaveBeenLastCalledWith({
    sshKey: "KEY",
    keyPassword: "phrase",
  });
});
