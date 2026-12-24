import { act, fireEvent, render, screen } from "@testing-library/react-native";
import {
  forgetPassphrases,
  withPassphrase,
} from "@/core/transport/local/passphrase";
import { PassphrasePromptHost } from "@/screens/exec/PassphrasePromptHost";
import { SshError } from "@/modules/termix-ssh";

jest.mock("@/ui", () => {
  const { Text, Pressable, View } = jest.requireActual("react-native");
  return {
    PromptSheet: ({ visible, title, description, onSubmit, onCancel }: any) =>
      visible ? (
        <View>
          <Text>{title}</Text>
          <Text>{description}</Text>
          <Pressable onPress={() => onSubmit("pw")}>
            <Text>submit</Text>
          </Pressable>
          <Pressable onPress={onCancel}>
            <Text>cancel</Text>
          </Pressable>
        </View>
      ) : null,
  };
});

const open = async (passphrase?: string) => {
  if (passphrase === "pw") return "session";
  throw new SshError("passphraseRequired", "locked");
};

beforeEach(forgetPassphrases);

test("a locked key asks for its passphrase and goes on", async () => {
  await render(<PassphrasePromptHost />);
  let session: Promise<string> = Promise.resolve("");
  await act(async () => {
    session = withPassphrase("k", "web", true, open);
  });
  expect(screen.getByText(/The SSH key for web is locked/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByText("submit"));
  });
  await expect(session).resolves.toBe("session");
  expect(screen.queryByText("Key passphrase")).toBeNull();
});

test("cancel gives a clear reason", async () => {
  await render(<PassphrasePromptHost />);
  let failed: Promise<unknown> = Promise.resolve();
  await act(async () => {
    failed = withPassphrase("k", "web", true, open).catch((e) => e);
  });
  await act(async () => {
    fireEvent.press(screen.getByText("cancel"));
  });
  expect(((await failed) as Error).message).toMatch(/no passphrase was given/);
});
