import { useState } from "react";
import { View } from "react-native";
import { CheckIcon, FileDirectoryOpenFillIcon } from "@/ui/icons";
import type { Snippet, SnippetFolder, SSHHost } from "@/types";
import {
  Button,
  Field,
  Input,
  List,
  ListRow,
  PickField,
  SettingRow,
  Sheet,
  SheetBody,
  Switch,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { MONO_FONT } from "@/constants/fonts";
import { toast } from "@/utils/toast";
import { useRepositories } from "@/core/data/hooks";
import { useActiveAccount } from "@/core/accounts";
import { HostPicker } from "./HostPicker";
import { filterIdOf, parseHostFilter, serializeHostFilter } from "./targets";
import { t } from "@/i18n";

/** Creates or edits one snippet. Mount it when it opens, with a fresh key. */
export function SnippetEditor({
  snippet,
  folders,
  hosts,
  onClose,
  onSaved,
}: {
  /** Null for a new one. */
  snippet: Snippet | null;
  folders: SnippetFolder[];
  hosts: SSHHost[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const color = useThemeColor();
  const repos = useRepositories();
  const account = useActiveAccount();
  const [form, setForm] = useState({
    name: snippet?.name ?? "",
    content: snippet?.content ?? "",
    description: snippet?.description ?? "",
    folder: snippet?.folder ?? "",
    isNote: !!snippet?.isNote,
  });
  const [saved] = useState(() => parseHostFilter(snippet?.hostFilter));
  const [picked, setPicked] = useState<Set<number> | null>(null);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Hosts may load after the editor opens, so the saved ones are matched late.
  const known = new Map(hosts.map((h) => [filterIdOf(h, account.kind), h.id]));
  const targets =
    picked ??
    new Set(saved.flatMap((id) => (known.has(id) ? [known.get(id)!] : [])));
  const unknown = saved.filter((id) => !known.has(id));

  const save = async () => {
    if (!form.name.trim()) {
      toast.error(t("settings.snippets.nameIsRequired"));
      return;
    }
    if (!form.content.trim()) {
      toast.error(t("settings.snippets.contentIsRequired"));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        content: form.content.trim(),
        description: form.description.trim() || undefined,
        folder: form.folder.trim(),
        isNote: form.isNote,
        hostFilter: serializeHostFilter([
          ...unknown,
          ...hosts
            .filter((h) => targets.has(h.id))
            .map((h) => filterIdOf(h, account.kind)),
        ]),
      };
      if (snippet) {
        await repos.snippets.update(snippet.id, payload);
        toast.success(t("settings.snippets.snippetUpdated"));
      } else {
        await repos.snippets.create(payload);
        toast.success(t("settings.snippets.snippetCreated"));
      }
      await onSaved();
      onClose();
    } catch {
      toast.error(t("settings.snippets.failedToSaveSnippet"));
    } finally {
      setSaving(false);
    }
  };

  const folderRow = (name: string, label: string, tint?: string) => (
    <ListRow
      key={name}
      title={label}
      icon={<FileDirectoryOpenFillIcon color={tint ?? color("fg-dim")} />}
      trailing={
        form.folder === name ? <CheckIcon color={color("accent")} /> : undefined
      }
      onPress={() => {
        setForm((f) => ({ ...f, folder: name }));
        setFolderOpen(false);
      }}
    />
  );

  return (
    <>
      <Sheet
        scroll
        visible={!targetsOpen}
        onClose={onClose}
        title={
          snippet
            ? t("settings.snippets.editSnippet")
            : t("settings.snippets.newSnippet")
        }
        footer={
          <View className="flex-row gap-2">
            <Button variant="normal" className="flex-1" onPress={onClose}>
              {t("settings.snippets.cancel")}
            </Button>
            <Button
              className="flex-1"
              loading={saving}
              onPress={() => void save()}
            >
              {snippet
                ? t("settings.snippets.save")
                : t("settings.snippets.create")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <Field label={t("settings.snippets.name")}>
            <Input
              value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
              placeholder={t("settings.snippets.eGUpdatePackages")}
              autoCapitalize="none"
            />
          </Field>
          <Field label={t("settings.snippets.content")}>
            <Input
              value={form.content}
              onChangeText={(v) => setForm((f) => ({ ...f, content: v }))}
              placeholder="e.g. sudo apt update && sudo apt upgrade -y"
              autoCapitalize="none"
              autoCorrect={false}
              multiline
              numberOfLines={3}
              style={{ fontFamily: MONO_FONT }}
            />
          </Field>
          <Field label={t("settings.snippets.descriptionOptional")}>
            <Input
              value={form.description}
              onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
              placeholder={t("settings.snippets.shortDescription")}
              autoCapitalize="sentences"
            />
          </Field>
          <Field label={t("settings.snippets.folderOptional")}>
            {/* Open under its field, since a sheet over this one can get lost. */}
            <PickField
              value={form.folder || t("settings.snippets.noFolder")}
              open={folderOpen}
              onPress={() => setFolderOpen((open) => !open)}
            />
            {folderOpen ? (
              <List>
                {folderRow("", t("settings.snippets.noFolder"))}
                {folders.map((f) =>
                  folderRow(f.name, f.name, f.color ?? undefined),
                )}
              </List>
            ) : null}
          </Field>
          {!form.isNote ? (
            <Field label={t("settings.snippets.targetHostsOptional")}>
              <PickField
                value={
                  targets.size
                    ? t("common.hostCount", { count: targets.size })
                    : undefined
                }
                placeholder={t("settings.snippets.none")}
                onPress={() => setTargetsOpen(true)}
              />
            </Field>
          ) : null}
          <SettingRow
            label={t("settings.snippets.note")}
            description={t("settings.snippets.pastedIntoTheTerminalWithout")}
            last
          >
            <Switch
              checked={form.isNote}
              onChange={(v) => setForm((f) => ({ ...f, isNote: v }))}
            />
          </SettingRow>
        </SheetBody>
      </Sheet>
      <HostPicker
        visible={targetsOpen}
        title={t("settings.snippets.targetHosts")}
        hosts={hosts}
        selected={targets}
        onChange={setPicked}
        onClose={() => setTargetsOpen(false)}
      />
    </>
  );
}
