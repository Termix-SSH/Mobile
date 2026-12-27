import * as Clipboard from "expo-clipboard";
import { CopyIcon } from "@/ui/icons";
import { Button, Sheet, SheetBody, Text } from "@/ui";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";

/** The whole connection log of a tab, with Copy for bug reports. */
export function ConnectionLogSheet({
  text,
  onClose,
}: {
  /** The formatted log; null hides the sheet. */
  text: string | null;
  onClose: () => void;
}) {
  const copy = async () => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    toast.success(t("terminal.connectionLogSheet.connectionLogCopied"));
  };
  return (
    <Sheet
      visible={text !== null}
      onClose={onClose}
      title={t("terminal.connectionLogSheet.connectionLog")}
      description={t("terminal.connectionLogSheet.copyItIntoABug")}
      scroll
      footer={
        <Button icon={<CopyIcon />} onPress={copy}>
          {t("terminal.connectionLogSheet.copy")}
        </Button>
      }
    >
      <SheetBody>
        <Text selectable className="font-mono text-small text-fg">
          {text ?? ""}
        </Text>
      </SheetBody>
    </Sheet>
  );
}
