import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { AccountClient } from "@/core/api/AccountClient";
import { createAuthApi } from "@/core/api/modules/auth";
import { ResetStep } from "@/screens/link/AccountSteps";
import { toast } from "@/utils/toast";

jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => () => "#000000",
}));
jest.mock("@/utils/toast", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const auth = {
  initiatePasswordReset: jest.fn(async () => ({ byEmail: true })),
  verifyPasswordResetCode: jest.fn(async () => ({ tempToken: "one-time" })),
  completePasswordReset: jest.fn(async () => ({})),
  getMinPasswordLength: jest.fn(async () => 12),
};
const client = { api: { auth } } as unknown as AccountClient;

test("a reset says the code was mailed and keeps the server's minimum", async () => {
  const onDone = jest.fn();
  await render(<ResetStep client={client} onDone={onDone} />);
  await fireEvent.changeText(screen.getByPlaceholderText("username"), "alice");
  await fireEvent.press(screen.getByText("Send reset code"));
  await screen.findByText(/on its way there/);
  await fireEvent.changeText(screen.getByPlaceholderText("123456"), "654321");
  await fireEvent.press(screen.getByText("Check code"));

  const field = await screen.findByPlaceholderText("Password");
  await fireEvent.changeText(field, "eleven-char");
  await fireEvent.press(screen.getByText("Save new password"));
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      "Use at least 12 characters for the password",
    ),
  );
  expect(auth.completePasswordReset).not.toHaveBeenCalled();

  await fireEvent.changeText(field, "twelve-chars");
  await fireEvent.press(screen.getByText("Save new password"));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(auth.completePasswordReset).toHaveBeenCalledWith(
    "alice",
    "one-time",
    "twelve-chars",
  );
});

test("a server from before 27.1 keeps its minimum of 6", async () => {
  const api = (get: () => Promise<unknown>) =>
    createAuthApi({ http: { auth: { get } } } as unknown as AccountClient);
  const old = api(async () => {
    throw new Error("404");
  });
  expect(await old.getMinPasswordLength()).toBe(6);
  const current = api(async () => ({ data: { minLength: 10 } }));
  expect(await current.getMinPasswordLength()).toBe(10);
});
