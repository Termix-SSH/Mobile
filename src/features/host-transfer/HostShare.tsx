import { useEffect, useMemo, useState } from "react";
import { ScrollView } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { useRepositories } from "@/core/data/hooks";
import { encodeHostShare } from "@/core/hosts/transfer/share";
import type { SSHHost } from "@/types";
import { toast } from "@/utils/toast";
import { ActionRow, Button, EmptyState, Text, useBottomInset } from "@/ui";
import { SPACE } from "@/constants/tokens";
import { QrCode } from "./QrCode";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

const QR_SIZE = 260;

export default function HostShare() {
  const bottom = useBottomInset();
  const router = useRouter();
  const repos = useRepositories();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [host, setHost] = useState<SSHHost | null | undefined>(undefined);

  useEffect(() => {
    repos.hosts
      .get(Number(id))
      .then(setHost)
      .catch(() => setHost(null));
  }, [id, repos]);

  const qr = useMemo(
    () => (host ? encodeHostShare(host, { compact: true }) : ""),
    [host],
  );

  const copy = async (password: boolean) => {
    if (!host) return;
    await Clipboard.setStringAsync(encodeHostShare(host, { password }));
    toast.success(
      password
        ? t("hostTransfer.hostShare.copiedWithThePassword")
        : t("hostTransfer.hostShare.copiedTheLink"),
    );
  };

  return (
    <Screen
      title={t("hostTransfer.hostShare.shareHost")}
      subtitle={host?.name || host?.ip}
      onBack={() => router.back()}
    >
      {host === null ? (
        <EmptyState
          title={t("hostTransfer.hostShare.thatHostNoLongerExists")}
        />
      ) : host ? (
        <>
          <ActionRow>
            <Button onPress={() => void copy(false)}>
              {t("hostTransfer.hostShare.copyLink")}
            </Button>
            {host.authType === "password" && host.password ? (
              <Button variant="normal" onPress={() => void copy(true)}>
                {t("hostTransfer.hostShare.copyLinkWithPassword")}
              </Button>
            ) : null}
          </ActionRow>
          <ScrollView
            contentContainerStyle={{
              padding: SPACE[3],
              gap: SPACE[3],
              alignItems: "center",
              paddingBottom: bottom + SPACE[3],
            }}
          >
            <QrCode value={qr} size={QR_SIZE} />
            <Text className="text-center text-small text-fg-dim">
              {t("hostTransfer.hostShare.scanThisInTermixOn", { deviceWord })}
            </Text>
          </ScrollView>
        </>
      ) : null}
    </Screen>
  );
}
