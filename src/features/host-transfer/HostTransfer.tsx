import { shareTempFile } from "@/utils/share-file";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { SettingsScreen } from "@/screens/settings/SettingsScreen";
import { useRepositories } from "@/core/data/hooks";
import { buildExport, withJumpHosts } from "@/core/hosts/transfer/termix-json";
import type { SSHHost } from "@/types";
import { toast } from "@/utils/toast";
import {
  LongRows,
  Button,
  Checkbox,
  ListRow,
  SectionCard,
  SettingRow,
  Sheet,
  Switch,
  Text,
  useBottomInset,
  useConfirm,
} from "@/ui";
import { SPACE } from "@/constants/tokens";
import { ImportPanel } from "./ImportPanel";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

export default function HostTransfer() {
  const router = useRouter();
  const repos = useRepositories();
  const confirm = useConfirm();
  const bottom = useBottomInset();
  const [hosts, setHosts] = useState<SSHHost[]>([]);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [everything, setEverything] = useState(true);
  const [secrets, setSecrets] = useState(false);

  const load = useCallback(async () => {
    setHosts(
      (await repos.hosts.list().catch(() => [])).filter((h) => !h.shared),
    );
  }, [repos]);

  useEffect(() => {
    void load();
    return repos.hosts.subscribe(() => void load());
  }, [load, repos]);

  const toggle = (id: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const chosen = useMemo(() => {
    const all = everything ? hosts : hosts.filter((h) => picked.has(h.id));
    return withJumpHosts(all, hosts);
  }, [everything, hosts, picked]);

  const makeExport = async () => {
    if (secrets) {
      const ok = await confirm({
        title: t("hostTransfer.includePasswordsAndKeys"),
        description: t("hostTransfer.anyoneWhoGetsThisFile"),
        confirmLabel: t("hostTransfer.includeThem"),
      });
      if (!ok) return null;
    }
    const logins = await repos.credentials.list().catch(() => []);
    return JSON.stringify(
      buildExport(chosen, logins, { share: !secrets }),
      null,
      2,
    );
  };

  const shareFile = async () => {
    if (chosen.length === 0)
      return toast.error(t("hostTransfer.pickAtLeastOneHost"));
    setBusy(true);
    try {
      const content = await makeExport();
      if (!content) return;
      const day = new Date().toISOString().slice(0, 10);
      await shareTempFile(`termix-hosts-${day}.json`, content, {
        mimeType: "application/json",
        dialogTitle: t("hostTransfer.saveYourTermixHosts"),
      });
    } catch (e: any) {
      toast.error(toUserMessage(e, t("hostTransfer.couldNotMakeTheFile")));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (chosen.length === 0)
      return toast.error(t("hostTransfer.pickAtLeastOneHost"));
    try {
      const content = await makeExport();
      if (!content) return;
      await Clipboard.setStringAsync(content);
      toast.success(t("hostTransfer.copiedToTheClipboard"));
    } catch (e: any) {
      toast.error(toUserMessage(e, t("hostTransfer.couldNotMakeTheFile")));
    }
  };

  return (
    <SettingsScreen
      title={t("hostTransfer.importAndExport")}
      subtitle={t("hostTransfer.moveHostsInAndOut")}
      onBack={() => router.back()}
    >
      <ScrollView
        contentContainerStyle={{
          padding: SPACE[3],
          gap: SPACE[3],
          paddingBottom: bottom + SPACE[3],
        }}
      >
        <SectionCard title={t("hostTransfer.import")} bodyClassName="gap-3 p-3">
          <Text className="text-small text-fg-dim">
            {t("hostTransfer.aTermixHostFileAn", { deviceWord })}
          </Text>
          <ImportPanel />
        </SectionCard>

        <SectionCard title={t("hostTransfer.export")}>
          <SettingRow
            label={t("hostTransfer.allHosts")}
            description={
              everything
                ? t("common.hostCount", { count: hosts.length })
                : t("hostTransfer.picked", { size: picked.size })
            }
          >
            <Switch
              checked={everything}
              onChange={setEverything}
              accessibilityLabel={t("hostTransfer.allHosts")}
            />
          </SettingRow>
          <SettingRow
            label={t("hostTransfer.includePasswordsAndKeys2")}
            description={t("hostTransfer.offMakesAFileSafe")}
            last
          >
            <Switch
              checked={secrets}
              onChange={setSecrets}
              accessibilityLabel={t("hostTransfer.includePasswordsAndKeys2")}
            />
          </SettingRow>
          <View className="flex-row flex-wrap gap-2 py-3">
            <Button loading={busy} onPress={() => void shareFile()}>
              {t("hostTransfer.shareAFile")}
            </Button>
            <Button
              variant="normal"
              disabled={busy}
              onPress={() => void copy()}
            >
              {t("hostTransfer.copy")}
            </Button>
            {!everything ? (
              <Button variant="normal" onPress={() => setPicking(true)}>
                {t("hostTransfer.pickHosts")}
              </Button>
            ) : null}
          </View>
        </SectionCard>
      </ScrollView>

      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t("hostTransfer.pickHosts")}
        scroll
      >
        <LongRows items={hosts}>
          {(h) => (
            <ListRow
              title={h.name || h.ip}
              meta={`${h.username ? `${h.username}@` : ""}${h.ip}:${h.port}`}
              selected={picked.has(h.id)}
              onPress={() => toggle(h.id)}
              end={
                <Checkbox
                  checked={picked.has(h.id)}
                  onChange={() => toggle(h.id)}
                  accessibilityLabel={h.name || h.ip}
                />
              }
            />
          )}
        </LongRows>
      </Sheet>
    </SettingsScreen>
  );
}
