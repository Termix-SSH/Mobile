import { View } from "react-native";
import type { ConnectionStatus } from "@/core/transport";
import { t } from "@/i18n";
import { Cover, Spinner, Text } from "@/ui";

/** Over the terminal until the shell has shown something. */
export function ConnectingCover({
  state,
  name,
  address,
  background,
  ink,
}: {
  state: ConnectionStatus;
  name: string;
  address: string;
  background: string;
  ink: string;
}) {
  return (
    <Cover color={background} style={{ zIndex: 120 }}>
      <Spinner captioned size="large" color={ink} />
      <View className="gap-1">
        <Text
          weight="strong"
          className="text-center text-medium"
          style={{ color: ink }}
        >
          {(state.status === "connecting" && state.retry > 0) ||
          state.status === "reconnecting"
            ? t("terminal.reconnecting")
            : state.status === "offline"
              ? t("terminal.waitingForNetwork")
              : state.status === "prompt"
                ? t("terminal.waitingForYou")
                : t("terminal.connecting")}
        </Text>
        <Text
          className="text-center text-small"
          style={{ color: ink, opacity: 0.7 }}
        >
          {name}
          {"  |  "}
          {address}
        </Text>
      </View>
    </Cover>
  );
}
