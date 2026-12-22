import { useRef, useState } from "react";
import { View } from "react-native";
import { SearchIcon, WrapIcon, ZoomInIcon, ZoomOutIcon } from "@/ui/icons";
import {
  Button,
  IconButton,
  InlineView,
  Text,
  ToolDivider,
  ToolRow,
  useConfirm,
} from "@/ui";
import { toUserMessage } from "@/core/errors";
import { toast } from "@/utils/toast";
import { EditorView, type EditorHandle } from "./editor/EditorView";
import { updateFileSettings, useFileSettings } from "./settings";
import { t } from "@/i18n";

/** The code editor for one remote file, saved back over the same connection. */
export function FileViewer({
  open,
  name,
  path,
  text,
  readOnly,
  onClose,
  onSave,
}: {
  open: boolean;
  name: string;
  path: string;
  text: string;
  readOnly?: boolean;
  onClose: () => void;
  onSave: (text: string) => Promise<void>;
}) {
  const confirm = useConfirm();
  const settings = useFileSettings();
  const editor = useRef<EditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (readOnly || saving || !editor.current) return;
    setSaving(true);
    try {
      const current = await editor.current.getText();
      await onSave(current);
      editor.current.markSaved();
      setDirty(false);
      toast.success(t("fileManager.fileViewer.saved", { name }));
    } catch (error) {
      toast.error(
        toUserMessage(error, t("fileManager.fileViewer.couldNotSaveTheFile")),
      );
    } finally {
      setSaving(false);
    }
  };

  const beforeClose = async () => {
    if (!dirty) return true;
    return confirm({
      title: t("fileManager.fileViewer.discardChanges"),
      description: t("fileManager.fileViewer.hasChangesThatAreNot", { name }),
      confirmLabel: t("fileManager.fileViewer.discard"),
      destructive: true,
    });
  };

  const size = settings.editorFontSize;
  return (
    <InlineView
      open={open}
      onClose={onClose}
      onBeforeClose={beforeClose}
      title={`${dirty ? "* " : ""}${name}`}
      subtitle={
        readOnly ? t("fileManager.fileViewer.readOnly", { path }) : path
      }
      bare
      scroll={false}
      actions={
        readOnly ? undefined : (
          <View className="pr-2">
            <Button
              size="sm"
              loading={saving}
              disabled={!dirty}
              onPress={() => void save()}
            >
              {t("fileManager.fileViewer.save")}
            </Button>
          </View>
        )
      }
    >
      <ToolRow>
        <IconButton
          icon={SearchIcon}
          label={t("fileManager.fileViewer.find")}
          onPress={() => editor.current?.openSearch()}
        />
        <ToolDivider />
        <IconButton
          icon={ZoomOutIcon}
          label={t("fileManager.fileViewer.smallerText")}
          onPress={() => updateFileSettings({ editorFontSize: size - 1 })}
        />
        <Text className="text-small text-fg-dim">{String(size)}</Text>
        <IconButton
          icon={ZoomInIcon}
          label={t("fileManager.fileViewer.biggerText")}
          onPress={() => updateFileSettings({ editorFontSize: size + 1 })}
        />
        <ToolDivider />
        <IconButton
          icon={WrapIcon}
          label={
            settings.editorWrap
              ? t("fileManager.fileViewer.turnOffLineWrap")
              : t("fileManager.fileViewer.wrapLines")
          }
          active={settings.editorWrap}
          onPress={() =>
            updateFileSettings({ editorWrap: !settings.editorWrap })
          }
        />
      </ToolRow>
      <EditorView
        ref={editor}
        text={text}
        name={name}
        path={path}
        readOnly={readOnly}
        fontSize={size}
        wrap={settings.editorWrap}
        onDirty={setDirty}
        onSave={() => void save()}
      />
    </InlineView>
  );
}
