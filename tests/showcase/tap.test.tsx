import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { fill, findScroller, tap, TapRoot } from "@/showcase/tap";

function Screen() {
  const [open, setOpen] = useState("");
  const [name, setName] = useState("");
  return (
    <View>
      <TapRoot />
      <Pressable onPress={() => setOpen("behind")}>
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

test("taps and types by label, the front most one first", async () => {
  await render(<Screen />);
  await act(() => tap("Edit"));
  expect(screen.getByText("open: front")).toBeTruthy();
  await act(() => tap("More"));
  expect(screen.getByText("open: front menu")).toBeTruthy();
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

test("scrolls the page, not a row of tabs drawn after it", () => {
  const scroller = (horizontal: boolean) => ({
    child: null as null,
    sibling: null as any,
    return: null as null,
    memoizedProps: { horizontal },
    stateNode: { scrollToEnd: jest.fn() },
  });
  const page = scroller(false);
  page.sibling = scroller(true);
  expect(findScroller(page)).toBe(page.stateNode);
});
