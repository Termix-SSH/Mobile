import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MainScreen } from "@/screens/shell/MainScreen";
import { useWindowInfo } from "@/utils/window-class";
import { SectionPage } from "./SectionPage";
import { SettingsList } from "./SettingsList";
import { sectionHref, SettingsSplit } from "./SettingsSplit";
import { directHref, useSettingsGroups } from "./schema";

/**
 * Settings, built from the schema in `./schema` and the feature registry: the
 * list of pages, with the picked one beside it on tablets.
 */
export default function Settings() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const groups = useSettingsGroups();
  const tablet = useWindowInfo().canSplit;
  const [picked, setPicked] = useState<string | null>(null);

  if (tablet) {
    // A page that is only a link has nothing to show here.
    const group =
      groups.find((g) => g.section.id === picked) ??
      groups.find((g) => !directHref(g))!;
    return (
      <SettingsSplit
        groups={groups}
        selected={group.section.id}
        initialQuery={params.q}
        onSelect={setPicked}
        title={group.section.title}
        keyboardAvoiding
      >
        <SectionPage group={group} />
      </SettingsSplit>
    );
  }

  return (
    <MainScreen>
      <SettingsList
        groups={groups}
        initialQuery={params.q}
        onSection={(group) =>
          router.push(
            (directHref(group) ?? sectionHref(group.section.id)) as never,
          )
        }
        onItem={(item) =>
          router.push((item.href ?? sectionHref(item.section)) as never)
        }
      />
    </MainScreen>
  );
}
