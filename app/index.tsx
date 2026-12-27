import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { openLastPage } from "@/screens/shell/last-page";

export default function Index() {
  useFocusEffect(useCallback(() => openLastPage(), []));
  return null;
}
