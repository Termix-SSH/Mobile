import { useState } from "react";
import { View } from "react-native";
import { DownloadIcon, GlobeIcon, ServerIcon } from "@/ui/icons";
import {
  Button,
  Card,
  List,
  ListRow,
  Sheet,
  SheetRow,
  ShortForm,
  Text,
} from "@/ui";
import { BrandMark } from "@/ui/BrandMark";
import { SIZES } from "@/constants/tokens";
import { ScreenHeader } from "@/components/Screen";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { ImportPanel } from "@/features/host-transfer/ImportPanel";
import { useRestoreBackup } from "@/screens/settings/RestoreBackup";
import { deviceWord } from "@/utils/device-word";
import { savedLanguage, t } from "@/i18n";
import {
  currentLanguageLabel,
  languageOptions,
  switchLanguage,
} from "@/i18n/options";

export type WelcomeChoice = "standalone" | "link" | "import";

function Choice({
  icon,
  title,
  body,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <ListRow
      title={title}
      icon={icon}
      meta={<Text className="text-small text-fg-dim">{body}</Text>}
      accessibilityLabel={title}
      accessibilityHint={body}
      onPress={onPress}
    />
  );
}

/**
 * The first screen of a new install. Using the app with no server is the
 * main path; linking a server and importing hosts are the other two.
 */
export default function Welcome({
  onDone,
}: {
  onDone: (choice: WelcomeChoice) => void;
}) {
  const muted = useThemeColor()("fg-dim");
  const [view, setView] = useState<"choose" | "import">("choose");
  const [imported, setImported] = useState(false);
  const [picking, setPicking] = useState(false);
  const restore = useRestoreBackup({
    accountId: LOCAL_ACCOUNT_ID,
    accountName: t("onboarding.welcome.thisDevice"),
    askFirst: false,
    onDone: () => setImported(true),
  });

  if (view === "import") {
    return (
      <>
        <ShortForm
          header={
            <ScreenHeader
              title={t("onboarding.welcome.import")}
              onBack={() => setView("choose")}
            />
          }
        >
          <Card title={t("onboarding.welcome.hosts")}>
            <Text className="text-normal text-fg-dim">
              {t("onboarding.welcome.aTermixHostFileYour", { deviceWord })}
            </Text>
            <ImportPanel
              onImported={(r) => r.created > 0 && setImported(true)}
            />
          </Card>
          <Card title={t("onboarding.welcome.backup")}>
            <Text className="text-normal text-fg-dim">
              {t("onboarding.welcome.aBackupThisAppMade")}
            </Text>
            <Button variant="normal" onPress={() => void restore.start()}>
              {t("onboarding.welcome.restoreABackup")}
            </Button>
          </Card>
          <Button onPress={() => onDone("import")}>
            {imported
              ? t("onboarding.welcome.done")
              : t("onboarding.welcome.skipForNow")}
          </Button>
        </ShortForm>
        {restore.sheet}
      </>
    );
  }

  const body = t("onboarding.welcome.hostsCredentialsAndSnippetsAre", {
    deviceWord,
  });
  return (
    <ShortForm
      icon={<BrandMark size={SIZES.touch} />}
      title="Termix"
      hint={t("onboarding.welcome.sshFilesAndRemoteDesktops", { deviceWord })}
    >
      <View className="gap-2">
        <Button
          accessibilityLabel={t("onboarding.welcome.useWithoutAServer")}
          accessibilityHint={body}
          onPress={() => onDone("standalone")}
        >
          {t("onboarding.welcome.useWithoutAServer")}
        </Button>
        <Text className="text-center text-small text-fg-dim">{body}</Text>
      </View>

      <List>
        <Choice
          icon={<ServerIcon color={muted} />}
          title={t("onboarding.welcome.linkATermixServer")}
          body={t("onboarding.welcome.syncYourHostsCredentialsSnippets")}
          onPress={() => onDone("link")}
        />
        <Choice
          icon={<DownloadIcon color={muted} />}
          title={t("onboarding.welcome.import")}
          body={t("onboarding.welcome.bringHostsFromATermix")}
          onPress={() => setView("import")}
        />
      </List>

      <Button
        variant="ghost"
        className="self-center"
        icon={<GlobeIcon />}
        accessibilityLabel={`${t("settings.language.label")}: ${currentLanguageLabel()}`}
        onPress={() => setPicking(true)}
      >
        {currentLanguageLabel()}
      </Button>

      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t("settings.language.label")}
        scroll
      >
        {languageOptions().map((o) => (
          <SheetRow
            key={o.value}
            label={o.label}
            description={o.description}
            selected={o.value === savedLanguage()}
            onPress={() => {
              setPicking(false);
              switchLanguage(o.value);
            }}
          />
        ))}
      </Sheet>
    </ShortForm>
  );
}
