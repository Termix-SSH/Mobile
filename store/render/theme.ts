import { loadFont } from "@remotion/google-fonts/JetBrainsMono";

export { palette, type Palette } from "./palette";

export const { fontFamily } = loadFont("normal", {
  weights: ["400", "500", "700", "800"],
  subsets: ["latin"],
});
