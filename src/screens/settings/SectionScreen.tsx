import { useLocalSearchParams, useRouter } from "expo-router";
import { SectionPage } from "./SectionPage";
import { SettingsScreen } from "./SettingsScreen";
import { useSettingsGroups } from "./schema";

/** One section of Settings on its own route. */
export default function SectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const groups = useSettingsGroups();
  const group = groups.find((g) => g.section.id === id) ?? groups[0];
  return (
    <SettingsScreen
      section={group.section.id}
      title={group.section.title}
      onBack={() => router.back()}
      keyboardAvoiding
    >
      <SectionPage group={group} />
    </SettingsScreen>
  );
}
