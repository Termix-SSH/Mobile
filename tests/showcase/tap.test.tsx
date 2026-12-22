import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { fill, hold, tap, TapRoot } from "@/showcase/tap";

function Screen({ onHold }: { onHold: () => void }) {
  const [open, setOpen] = useState("");
  const [name, setName] = useState("");
  return (
    <View>
      <TapRoot />
      <Pressable onPress={() => setOpen("behind")} onLongPress={onHold}>
        <Text>Edit</Text>
      </Pressable>
      <Pressable disabled onPress={() => setOpen("off")}>
        <Text>Save</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="More"
        onPress={() => setOpen("front menu")}
      />
      <View>
        <Pressable onPress={() => setOpen("front")}>
          <Text>Edit</Text>
        </Pressable>
      </View>
      <TextInput placeholder="Name" value={name} onChangeText={setName} />
      <Text>{`open: ${open}`}</Text>
      <Text>{`name: ${name}`}</Text>
    </View>
  );
}

test("taps, holds and types by label, the front most one first", async () => {
  const onHold = jest.fn();
  await render(<Screen onHold={onHold} />);
  await act(() => tap("Edit"));
  expect(screen.getByText("open: front")).toBeTruthy();
  await act(() => tap("More"));
  expect(screen.getByText("open: front menu")).toBeTruthy();
  await act(() => hold("Edit"));
  expect(onHold).toHaveBeenCalled();
  await act(() => fill("Name", "web-01"));
  expect(screen.getByText("name: web-01")).toBeTruthy();
});

test("a label that never shows says which one", async () => {
  jest.useFakeTimers();
  try {
    await render(<TapRoot />);
    const failed = expect(tap("Nope")).rejects.toThrow("Nothing to tap: Nope");
    await jest.advanceTimersByTimeAsync(11_000);
    await failed;
  } finally {
    jest.useRealTimers();
  }
});
