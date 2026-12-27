import { useEffect, useRef } from "react";
import { Pressable, ScrollView } from "react-native";
import { ChevronRightIcon } from "@/ui/icons";
import { Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { crumbs } from "../backend/paths";
import { t } from "@/i18n";

/** The path as tappable parts, scrolled to the end. */
export function Breadcrumbs({
  path,
  onNavigate,
}: {
  path: string;
  onNavigate: (path: string) => void;
}) {
  const color = useThemeColor();
  const scroll = useRef<ScrollView>(null);
  const parts = crumbs(path);

  useEffect(() => {
    const id = setTimeout(
      () => scroll.current?.scrollToEnd({ animated: false }),
      0,
    );
    return () => clearTimeout(id);
  }, [path]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ alignItems: "center" }}
      className="min-w-0 flex-1"
    >
      {parts.map((part, i) => {
        const last = i === parts.length - 1;
        return (
          <Pressable
            key={part.path}
            onPress={() => !last && onNavigate(part.path)}
            accessibilityRole="button"
            accessibilityLabel={t("fileManager.list.breadcrumbs.goTo", {
              path: part.path,
            })}
            className="min-h-touch flex-row items-center"
          >
            {i > 1 ? (
              <ChevronRightIcon size={12} color={color("fg-dim")} />
            ) : null}
            <Text
              weight={last ? "strong" : "normal"}
              className={`px-1 text-normal ${last ? "text-fg" : "text-fg-dim"}`}
            >
              {part.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
