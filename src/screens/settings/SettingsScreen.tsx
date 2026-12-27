import { usePathname } from "expo-router";
import { Screen } from "@/components/Screen";
import { useWindowInfo } from "@/utils/window-class";
import { SettingsSplit } from "./SettingsSplit";
import { directHref, useSettingsGroups } from "./schema";

type Props = Pick<
  React.ComponentProps<typeof Screen>,
  | "title"
  | "subtitle"
  | "onBack"
  | "headerRight"
  | "children"
  | "overlay"
  | "keyboardAvoiding"
> & {
  /** The id, on a section's own page. */
  section?: string;
};

function TabletScreen({ section, onBack, ...props }: Props) {
  const groups = useSettingsGroups();
  const pathname = usePathname();
  const linked = groups.find((g) =>
    g.items.some((item) => item.href === pathname),
  );
  // The list is right there, so only a page opened from another one goes back.
  const fromList = !!section || (!!linked && directHref(linked) === pathname);
  return (
    <SettingsSplit
      {...props}
      groups={groups}
      selected={section ?? linked?.section.id}
      onBack={fromList ? undefined : onBack}
    />
  );
}

/**
 * A page of Settings: on phones with Back to the list, on tablets beside the
 * list.
 */
export function SettingsScreen({ section, ...props }: Props) {
  const tablet = useWindowInfo().canSplit;
  if (tablet) return <TabletScreen section={section} {...props} />;
  return <Screen {...props} />;
}
