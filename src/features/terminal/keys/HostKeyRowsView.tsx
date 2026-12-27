import { View } from "react-native";
import { useBottomInset } from "@/ui/bottom-inset";
import { Screen } from "@/components/Screen";
import type { SessionMenuContext } from "@/core/features/types";
import { KeyLayoutEditor } from "./KeyLayoutEditor";
import { useKeyLayout } from "./useKeyLayout";
import { t } from "@/i18n";
import { saveSetting } from "@/utils/save-setting";

/** Key rows for one host. Changing anything gives the host its own copy. */
export function HostKeyRowsView({
  ctx,
  onClose,
}: {
  ctx: SessionMenuContext;
  onClose: () => void;
}) {
  const bottomInset = useBottomInset();
  const { layout, own, setHostLayout } = useKeyLayout(ctx.session.host);
  return (
    <Screen
      title={t("terminal.keys.hostKeyRowsView.keyRows")}
      subtitle={
        own
          ? t("terminal.keys.hostKeyRowsView.onlyFor", {
              name: ctx.session.host.name,
            })
          : t("terminal.keys.hostKeyRowsView.usingTheAppSRows", {
              name: ctx.session.host.name,
            })
      }
      onBack={onClose}
      keyboardAvoiding
    >
      <View className="flex-1" style={{ paddingBottom: bottomInset }}>
        <KeyLayoutEditor
          layout={layout}
          onChange={(next) => saveSetting(setHostLayout(next))}
          onReset={() => saveSetting(setHostLayout(null))}
          resetLabel={t("terminal.keys.hostKeyRowsView.useTheAppSRows")}
        />
      </View>
    </Screen>
  );
}
