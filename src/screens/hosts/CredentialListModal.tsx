import { useEffect, useState, useMemo } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { KeyIcon, LockIcon, PencilIcon, TrashIcon } from "@/ui/icons";
import { Credential } from "@/types";
import {
  ActionRow,
  AddButton,
  EmptyState,
  InlineView,
  ListRow,
  LoadingState,
  Pane,
  SearchBox,
  Text,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import CredentialEditor from "@/screens/hosts/credentials/CredentialEditor";
import { useDeleteCredential } from "@/screens/hosts/useDeleteCredential";
import { useRepositories } from "@/core/data/hooks";
import { t as tr } from "@/i18n";
import { toUserMessage } from "@/core/errors";

export default function CredentialListModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const color = useThemeColor();
  const repos = useRepositories();
  const remove = useDeleteCredential();

  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [formCredential, setFormCredential] = useState<Credential | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      setCredentials(await repos.credentials.list());
    } catch (e: any) {
      toast.error(
        toUserMessage(
          e,
          tr("hosts.credentialListModal.couldNotLoadCredentials"),
        ),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    setSearchQuery("");
    load();
    // Reload when logins change (a save here, or a sync).
    return repos.credentials.subscribe(() => {
      void load(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, repos]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return credentials;
    return credentials.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.username?.toLowerCase().includes(q) ||
        c.folder?.toLowerCase().includes(q) ||
        c.tags?.some((t) => t.toLowerCase().includes(q)),
    );
  }, [credentials, searchQuery]);

  const openCreate = () => {
    setFormCredential(null);
    setFormOpen(true);
  };

  const openEdit = (c: Credential) => {
    setFormCredential(c);
    setFormOpen(true);
  };

  const searching = !!searchQuery.trim();
  const muted = color("fg-dim");

  return (
    <>
      <InlineView
        open={visible}
        onClose={onClose}
        title={tr("hosts.credentialListModal.credentials")}
        scroll={false}
        bare
      >
        <ActionRow fit>
          <AddButton onPress={openCreate}>
            {tr("hosts.credentialListModal.addCredential")}
          </AddButton>
          <Pane className="min-w-0 flex-1">
            <SearchBox
              placeholder={tr("hosts.credentialListModal.searchCredentials")}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </Pane>
        </ActionRow>

        {loading ? (
          <LoadingState
            className="flex-1"
            label={tr("hosts.credentialListModal.loadingCredentials")}
          />
        ) : (
          <ScrollView
            className="flex-1"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => load(true)}
                tintColor={muted}
                colors={[muted]}
              />
            }
            keyboardShouldPersistTaps="handled"
          >
            {filtered.length === 0 ? (
              <EmptyState
                icon={KeyIcon}
                title={
                  searching
                    ? tr(
                        "hosts.credentialListModal.noCredentialsMatchYourSearch",
                      )
                    : tr("hosts.credentialListModal.noCredentialsYet")
                }
              />
            ) : (
              filtered.map((c) => (
                <ListRow
                  key={c.id}
                  title={c.name}
                  icon={
                    c.authType === "key" ? (
                      <KeyIcon color={muted} />
                    ) : (
                      <LockIcon color={muted} />
                    )
                  }
                  meta={[
                    c.authType === "key"
                      ? tr("hosts.credentialListModal.sshKey")
                      : tr("hosts.credentialListModal.password"),
                    c.username,
                    c.folder,
                  ]
                    .filter(Boolean)
                    .join(" | ")}
                  trailing={
                    c.usageCount > 0 ? (
                      <Text className="text-small text-fg-dim">
                        {tr("hosts.credentialListModal.hostCount", {
                          count: c.usageCount,
                        })}
                      </Text>
                    ) : null
                  }
                  onPress={() => openEdit(c)}
                  menu={[
                    {
                      id: "edit",
                      label: tr("hosts.credentialListModal.edit"),
                      icon: PencilIcon,
                      onPress: () => openEdit(c),
                    },
                    {
                      id: "delete",
                      label: tr("hosts.credentialListModal.delete"),
                      icon: TrashIcon,
                      destructive: true,
                      onPress: () => void remove(c),
                    },
                  ]}
                />
              ))
            )}
          </ScrollView>
        )}
      </InlineView>

      {/* Create / edit form stacked on top */}
      <CredentialEditor
        visible={formOpen}
        credential={formCredential}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load(true);
        }}
      />
    </>
  );
}
