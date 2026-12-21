import { useRef, useState } from "react";
import { Pressable } from "react-native";
import {
  ZoomOutIcon,
  ZoomInIcon,
  CheckIcon,
  SearchIcon,
  WrapIcon,
} from "@/ui/icons";
import { InlineView, useConfirm } from "@/ui";
import { useUiColors } from "@/contexts/ThemeContext";
import { toUserMessage } from "@/core/errors";
import { toast } from "@/utils/toast";
import { EditorView, type EditorHandle } from "./editor/EditorView";
import { updateFileSettings, useFileSettings } from "./settings";
import { t } from "@/i18n";

function HeaderButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`h-10 w-10 items-center justify-center active:bg-muted ${disabled ? "opacity-40" : ""}`}
    >
      {children}
    </Pressable>
  );
}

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
  const colors = useUiColors();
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
        <>
          <HeaderButton
            label={t("fileManager.fileViewer.find")}
            onPress={() => editor.current?.openSearch()}
          >
            <SearchIcon size={17} color={colors.text} />
          </HeaderButton>
          <HeaderButton
            label={t("fileManager.fileViewer.smallerText")}
            onPress={() => updateFileSettings({ editorFontSize: size - 1 })}
          >
            <ZoomOutIcon size={17} color={colors.text} />
          </HeaderButton>
          <HeaderButton
            label={t("fileManager.fileViewer.biggerText")}
            onPress={() => updateFileSettings({ editorFontSize: size + 1 })}
          >
            <ZoomInIcon size={17} color={colors.text} />
          </HeaderButton>
          <HeaderButton
            label={
              settings.editorWrap
                ? t("fileManager.fileViewer.turnOffLineWrap")
                : t("fileManager.fileViewer.wrapLines")
            }
            onPress={() =>
              updateFileSettings({ editorWrap: !settings.editorWrap })
            }
          >
            <WrapIcon
              size={17}
              color={settings.editorWrap ? colors.brand : colors.text}
            />
          </HeaderButton>
          {!readOnly ? (
            <HeaderButton
              label={t("fileManager.fileViewer.save")}
              onPress={() => void save()}
              disabled={!dirty || saving}
            >
              <CheckIcon
                size={17}
                color={dirty ? colors.brand : colors.textMuted}
              />
            </HeaderButton>
          ) : null}
        </>
      }
    >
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
