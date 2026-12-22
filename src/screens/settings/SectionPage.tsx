import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { SectionCard, SettingsLinkRow } from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { sectionCards, type SettingsGroup } from "./schema";

/** One settings page: its cards of rows. */
export function SectionPage({ group }: { group: SettingsGroup }) {
  const router = useRouter();
  const bottom = useBottomInset();
  return (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottom }}
      contentContainerClassName="gap-3 p-3"
    >
      {sectionCards(group).map(({ key, title, items }) => {
        const rows = items.map((item) =>
          item.Control ? (
            <item.Control key={item.id} />
          ) : (
            <SettingsLinkRow
              key={item.id}
              label={item.label}
              description={item.description}
              icon={item.icon}
              destructive={item.destructive}
              onPress={() => router.push(item.href as never)}
            />
          ),
        );
        // An item with its own card draws it.
        return items[0].ownCard ? (
          rows
        ) : (
          <SectionCard key={key} title={title}>
            {rows}
          </SectionCard>
        );
      })}
    </ScrollView>
  );
}
