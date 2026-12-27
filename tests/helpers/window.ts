import { act } from "@testing-library/react-native";
import { Dimensions } from "react-native";

/** Sets the window the app lays itself out for. Jest's own is a small tablet. */
export async function setWindow(width: number, height: number) {
  const size = { width, height, scale: 2, fontScale: 1 };
  await act(async () => {
    Dimensions.set({ window: size, screen: size });
  });
}

export const phoneWindow = () => setWindow(390, 844);
export const tabletWindow = () => setWindow(1280, 800);
