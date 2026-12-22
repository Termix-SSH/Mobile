import { ScrollView } from "react-native";
import { CopyIcon, PencilIcon, PlayIcon, TrashIcon } from "@/ui/icons";
import type { Snippet } from "@/types";
import { ActionRow, Button, DetailRow, SectionCard, Surface, Text } from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { MONO_FONT } from "@/constants/fonts";
import { SPACE } from "@/constants/tokens";
import { t } from "@/i18n";

/** One snippet: what can be done with it, its command and its settings. */
export function SnippetDetail({
  snippet,
  targets,
  onCopy,
  onRun,
  onEdit,
  onDelete,
}: {
  snippet: Snippet;
  /** How many hosts it is saved for. */
  targets: number;
  onCopy: () => void;
  /** Left out for notes and when there is no host to run on. */
  onRun?: () => void;
  /** Left out for snippets someone else shared. */
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const bottom = useBottomInset();
  return (
    <Surface className="flex-1">
      <ActionRow>
        <Button icon={<CopyIcon />} onPress={onCopy}>
          {t("settings.snippets.copy2")}
        </Button>
        {onRun ? (
          <Button variant="normal" icon={<PlayIcon />} onPress={onRun}>
            {t("settings.snippets.runOnHosts2")}
          </Button>
        ) : null}
        {onEdit ? (
          <Button variant="normal" icon={<PencilIcon />} onPress={onEdit}>
            {t("settings.snippets.edit")}
          </Button>
        ) : null}
        {onDelete ? (
          <Button variant="danger" icon={<TrashIcon />} onPress={onDelete}>
            {t("settings.snippets.delete2")}
          </Button>
        ) : null}
      </ActionRow>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 p-3"
        contentContainerStyle={{ paddingBottom: bottom + SPACE[3] }}
      >
        <SectionCard title={t("settings.snippets.content")} bodyClassName="p-3">
          <Text
            selectable
            className="text-small"
            style={{ fontFamily: MONO_FONT }}
          >
            {snippet.content}
          </Text>
        </SectionCard>
        <SectionCard title={t("settings.snippets.details")}>
          {snippet.description ? (
            <DetailRow
              label={t("settings.snippets.description")}
              value={snippet.description}
            />
          ) : null}
          <DetailRow
            label={t("settings.snippets.folder")}
            value={snippet.folder || t("settings.snippets.noFolder")}
          />
          <DetailRow
            label={t("settings.snippets.targetHosts")}
            value={
              targets
                ? t("common.hostCount", { count: targets })
                : t("settings.snippets.none")
            }
          />
          {snippet.isNote ? (
            <DetailRow
              label={t("settings.snippets.note")}
              value={t("settings.snippets.pastedIntoTheTerminalWithout")}
            />
          ) : null}
        </SectionCard>
      </ScrollView>
    </Surface>
  );
}
