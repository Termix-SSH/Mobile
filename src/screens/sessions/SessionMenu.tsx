import { useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ColumnsIcon,
  DuplicateIcon,
  PencilIcon,
  XIcon,
  XCircleIcon,
} from "@/ui/icons";
import { PromptSheet, Sheet, SheetRow, useConfirm } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { accounts, useClient } from "@/core/accounts";
import { features, useSideLists } from "@/core/features";
import type {
  CompanionDef,
  SessionMenuContext,
  SessionMenuItemDef,
} from "@/core/features/types";
import { displayTitle } from "@/contexts/session-tabs";
import type { TerminalSession } from "@/contexts/TerminalSessionsContext";
import { t } from "@/i18n";

/**
 * A tab's menu: rename, another tab on the host, move, close, and whatever
 * the tab's features add, like find or a share link.
 */
export function SessionMenu({
  session,
  index,
  count,
  handle,
  onClose,
  onRename,
  onDuplicate,
  onMove,
  onCloseTab,
  onView,
  companions = [],
  companionOpen,
  companionAsTab,
  onCompanion,
  splitTargets = [],
  splitOn = false,
  onSplit,
  onCloseAll,
  onSideList,
}: {
  session: TerminalSession | null;
  index: number;
  count: number;
  handle: SessionMenuContext["handle"];
  onClose: () => void;
  onRename: (title: string) => void;
  onDuplicate: () => void;
  onMove: (toIndex: number) => void;
  onCloseTab: () => void;
  /** A feature item asked to show its view. */
  onView: (item: SessionMenuItemDef, ctx: SessionMenuContext) => void;
  /** Panels that can sit beside this tab. */
  companions?: CompanionDef[];
  companionOpen?: string | null;
  /** On phones a panel opens as its own tab instead. */
  companionAsTab?: boolean;
  onCompanion?: (id: string) => void;
  /** Tabs this one can share the screen with, on large screens. */
  splitTargets?: TerminalSession[];
  /** This tab is in split view now. */
  splitOn?: boolean;
  /** Puts a tab beside this one, or null to end split view. */
  onSplit?: (sessionId: string | null) => void;
  onCloseAll?: () => void;
  /** Opens snippets, history or another list over a terminal. */
  onSideList?: (id: string) => void;
}) {
  const color = useThemeColor();
  const client = useClient(session?.accountId ?? null);
  const confirm = useConfirm();
  const [renaming, setRenaming] = useState(false);
  const [picking, setPicking] = useState(false);

  const ctx = useMemo<SessionMenuContext | null>(() => {
    if (!session) return null;
    return {
      account: accounts.find(session.accountId) ?? accounts.active(),
      client,
      session,
      handle,
      transport: session.transport ?? null,
    };
  }, [session, client, handle]);
  const items = useMemo(
    () => (ctx ? features.sessionMenuItems(ctx) : []),
    [ctx],
  );

  const icon = (Icon: typeof PencilIcon) => <Icon color={color("fg-dim")} />;
  const lists = useSideLists();
  const sideLists =
    onSideList && features.sessionHas(session?.type, "terminal-input")
      ? lists
      : [];
  const pick = (fn: () => void) => () => {
    onClose();
    fn();
  };

  return (
    <>
      <Sheet
        visible={session !== null && !renaming && !picking}
        onClose={onClose}
        title={session ? displayTitle(session) : undefined}
        scroll
      >
        <SheetRow
          icon={icon(PencilIcon)}
          label={t("sessions.sessionMenu.rename")}
          onPress={() => setRenaming(true)}
        />
        <SheetRow
          icon={icon(DuplicateIcon)}
          label={t("sessions.sessionMenu.newTabOnThisHost")}
          onPress={pick(onDuplicate)}
        />
        {companions.map((c) => (
          <SheetRow
            key={`companion-${c.id}`}
            icon={icon(c.icon as typeof PencilIcon)}
            label={
              companionAsTab
                ? t("sessions.sessionMenu.here", { title: c.title })
                : companionOpen === c.id
                  ? t("sessions.sessionMenu.hidePanel", { title: c.title })
                  : t("sessions.sessionMenu.showPanel", { title: c.title })
            }
            onPress={pick(() => onCompanion?.(c.id))}
          />
        ))}
        {splitOn ? (
          <SheetRow
            icon={icon(ColumnsIcon)}
            label={t("sessions.sessionMenu.endSplitView")}
            onPress={pick(() => onSplit?.(null))}
          />
        ) : splitTargets.length > 0 && onSplit ? (
          <SheetRow
            icon={icon(ColumnsIcon)}
            label={t("sessions.sessionMenu.splitViewWith")}
            onPress={() => setPicking(true)}
          />
        ) : null}
        {sideLists.map((list) => (
          <SheetRow
            key={`list-${list.id}`}
            icon={icon(list.icon as typeof PencilIcon)}
            label={list.label}
            onPress={pick(() => onSideList?.(list.id))}
          />
        ))}
        {items.map((item) => (
          <SheetRow
            key={item.id}
            icon={icon(item.icon as typeof PencilIcon)}
            label={item.label}
            onPress={pick(() => {
              if (!ctx) return;
              if (item.view) onView(item, ctx);
              else item.run?.(ctx);
            })}
          />
        ))}
        {index > 0 ? (
          <SheetRow
            icon={icon(ArrowLeftIcon)}
            label={t("sessions.sessionMenu.moveLeft")}
            onPress={pick(() => onMove(index - 1))}
          />
        ) : null}
        {index < count - 1 ? (
          <SheetRow
            icon={icon(ArrowRightIcon)}
            label={t("sessions.sessionMenu.moveRight")}
            onPress={pick(() => onMove(index + 1))}
          />
        ) : null}
        <SheetRow
          icon={<XIcon color={color("error")} />}
          label={t("sessions.sessionMenu.closeTab")}
          destructive
          onPress={pick(onCloseTab)}
        />
        {onCloseAll && count > 1 ? (
          <SheetRow
            icon={<XCircleIcon color={color("error")} />}
            label={t("sessions.sessionMenu.closeAllTabs")}
            destructive
            onPress={pick(async () => {
              const ok = await confirm({
                title: t("sessions.sessionMenu.closeAllTabs2", { count }),
                description: t("sessions.sessionMenu.everySessionEnds"),
                confirmLabel: t("sessions.sessionMenu.closeAll"),
              });
              if (ok) onCloseAll();
            })}
          />
        ) : null}
      </Sheet>
      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t("sessions.sessionMenu.splitViewWith2")}
        scroll
      >
        {splitTargets.map((target) => (
          <SheetRow
            key={target.id}
            label={displayTitle(target)}
            onPress={() => {
              setPicking(false);
              onClose();
              onSplit?.(target.id);
            }}
          />
        ))}
      </Sheet>
      <PromptSheet
        visible={renaming}
        title={t("sessions.sessionMenu.renameTab")}
        description={t("sessions.sessionMenu.leaveItEmptyToUse")}
        defaultValue={session?.customTitle ?? ""}
        placeholder={session?.title}
        validate={() => true}
        onCancel={() => setRenaming(false)}
        onSubmit={(value) => {
          setRenaming(false);
          onClose();
          onRename(value);
        }}
      />
    </>
  );
}
