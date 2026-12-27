import { View } from "react-native";
import { useRouter } from "expo-router";
import { MainScreen } from "@/screens/shell/MainScreen";
import { SIZES } from "@/constants/tokens";
import { Pane, ViewHeader } from "@/ui";
import { SettingsList } from "./SettingsList";
import { directHref, type SettingsGroup } from "./schema";

export const sectionHref = (id: string) => `/tabs/settings/Section?id=${id}`;

/** The list at the left and one page at the right, for tablets. */
export function SettingsSplit({
  groups,
  selected,
  initialQuery,
  onSelect,
  title,
  subtitle,
  onBack,
  headerRight,
  children,
  overlay,
  keyboardAvoiding,
}: {
  groups: SettingsGroup[];
  selected?: string;
  initialQuery?: string;
  /** Show a section's page. Left out, it is opened as a route. */
  onSelect?: (id: string) => void;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  overlay?: React.ReactNode;
  keyboardAvoiding?: boolean;
}) {
  const router = useRouter();
  // From the tab a page goes on top of it, from a page it takes its place.
  const go = (href: string) =>
    onSelect ? router.push(href as never) : router.replace(href as never);
  const show = (id: string) =>
    onSelect ? onSelect(id) : router.replace(sectionHref(id) as never);

  return (
    <MainScreen overlay={overlay} keyboardAvoiding={keyboardAvoiding} frameTop>
      <View className="flex-1 flex-row">
        <Pane tone="frame" edge="right" style={{ width: SIZES.list }}>
          <SettingsList
            groups={groups}
            selected={selected ?? ""}
            initialQuery={initialQuery}
            onSection={(group) => {
              const href = directHref(group);
              if (href) go(href);
              else show(group.section.id);
            }}
            onItem={(item) => {
              if (item.href) go(item.href);
              else show(item.section);
            }}
          />
        </Pane>
        <View className="min-w-0 flex-1">
          {title ? (
            <ViewHeader
              title={title}
              subtitle={subtitle}
              onBack={onBack}
              actions={headerRight}
            />
          ) : null}
          <Pane className="flex-1">{children}</Pane>
        </View>
      </View>
    </MainScreen>
  );
}
