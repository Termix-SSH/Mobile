import { Redirect, useLocalSearchParams } from "expo-router";

// Spelled out here, so normal builds leave the gallery out of the bundle.
const on = __DEV__ || process.env.EXPO_PUBLIC_SHOWCASE === "1";
const pages: typeof import("@/showcase/Gallery") | null = on
  ? require("@/showcase/Gallery")
  : null;

/** Every shared part in every state. Development and showcase builds only. */
export default function GalleryRoute() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  if (!pages) return <Redirect href="/" />;
  return <pages.Gallery page={Number(page) || 1} />;
}
