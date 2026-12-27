import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { toast as sonnerToast } from "sonner-native";
import {
  BellIcon,
  ChevronDownIcon,
  CopyIcon,
  DatabaseIcon,
  GearIcon,
  KeyIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  ServerIcon,
  SyncIcon,
  TerminalIcon,
  TrashIcon,
} from "@/ui/icons";
import { Screen } from "@/components/Screen";
import {
  AccordionSection,
  ActionRow,
  AddButton,
  AdvancedBlock,
  Badge,
  Button,
  Card,
  CardGrid,
  Checkbox,
  ChoiceRow,
  DocsLink,
  DragHandle,
  EmptyState,
  FloatBox,
  FormActions,
  FormPage,
  FormRow,
  IconButton,
  Input,
  KeyCap,
  List,
  ListGroup,
  ListRow,
  LoadingState,
  MenuPanel,
  Meter,
  Notice,
  Pane,
  PasswordInput,
  PinPad,
  ProgressBar,
  SeekBar,
  SearchBox,
  SectionCard,
  Segmented,
  Select,
  SettingRow,
  SettingsLinkRow,
  Sheet,
  SheetRow,
  Spinner,
  StatusDot,
  Switch,
  Table,
  TableHead,
  Tabs,
  Text,
  Toaster,
  ToolDivider,
  ToolRow,
  ToolTab,
  TOOL_ROW_HEIGHT,
  useConfirm,
  useFloatShadow,
  useSideInsets,
  useTopInset,
  type MenuItem,
} from "@/ui";
import { DataValues } from "@/ui/DataValues";
import {
  RemoteCover,
  RemoteKeyStrip,
} from "@/features/remote-desktop/RemoteChrome";
import { HostKeyVerificationDialog } from "@/screens/dialogs/HostKeyVerificationDialog";
import { PassphraseDialog } from "@/screens/dialogs/PassphraseDialog";
import { SSHAuthDialog } from "@/screens/dialogs/SSHAuthDialog";
import { TailscaleCheckDialog } from "@/screens/dialogs/TailscaleCheckDialog";
import { TOTPDialog } from "@/screens/dialogs/TOTPDialog";
import { WarpgateDialog } from "@/screens/dialogs/WarpgateDialog";

/*
 * Every shared part in every state, a screen at a time, for the preview shots
 * (scenarios gallery-1 and up) and for looking at in development. Its words are
 * samples, never shown to users, so they skip i18n.
 */

const none = () => {};

const MENU: MenuItem[] = [
  { id: "open", label: "Open terminal", icon: TerminalIcon, onPress: none },
  { id: "copy", label: "Copy address", shortcut: "Ctrl+C", onPress: none },
  { id: "edit", label: "Edit", icon: PencilIcon, onPress: none },
  { id: "wake", label: "Wake", disabled: true, onPress: none },
  {
    id: "delete",
    label: "Delete",
    icon: TrashIcon,
    destructive: true,
    separated: true,
    onPress: none,
  },
];

const FOLDERS = [
  { value: "prod", label: "Production" },
  { value: "home", label: "Home", description: "Behind the VPN" },
  { value: "lab", label: "Lab" },
];

function Row({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center gap-2">{children}</View>
  );
}

/** One sample of each picker, kept in state so they work when touched. */
function useSample<T>(start: T) {
  const [value, onChange] = useState<T>(start);
  return { value, onChange };
}

function Buttons() {
  return (
    <CardGrid>
      <Card title="Buttons" icon={PlayIcon} actions={<DocsLink page="" />}>
        <Row>
          <Button>Save</Button>
          <Button variant="normal">Test</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="link">Read more</Button>
        </Row>
        <Row>
          <AddButton>Add host</AddButton>
          <Button variant="normal" icon={<SyncIcon />}>
            Sync now
          </Button>
          <Button variant="danger" icon={<TrashIcon />}>
            Remove
          </Button>
        </Row>
      </Card>
      <Card title="Off and busy" icon={SyncIcon}>
        <Row>
          <Button disabled>Save</Button>
          <Button variant="normal" disabled icon={<SyncIcon />}>
            Sync now
          </Button>
          <Button variant="ghost" disabled>
            Skip
          </Button>
        </Row>
        <Row>
          <Button loading>Save</Button>
          <Button variant="normal" loading icon={<SyncIcon />}>
            Sync now
          </Button>
          <Spinner />
        </Row>
      </Card>
      <Card title="Small and icons" icon={GearIcon}>
        <Row>
          <Button size="sm">Run</Button>
          <Button size="sm" variant="normal">
            Stop
          </Button>
          <Button size="sm" variant="danger">
            Kill
          </Button>
          <IconButton icon={BellIcon} label="Alerts" />
          <IconButton icon={CopyIcon} label="Copy" variant="normal" />
          <IconButton small icon={PencilIcon} label="Edit" />
          <AddButton iconOnly>Add key</AddButton>
        </Row>
      </Card>
      <Card title="Text" icon={PencilIcon}>
        <Text className="text-title">Title 20</Text>
        <Text className="text-large">Large 16</Text>
        <Text className="text-medium">Medium 14</Text>
        <Text className="text-normal">
          Normal 13, <Text weight="strong">strong</Text>
        </Text>
        <Text className="text-small text-fg-dim">Small 12, dim</Text>
        <Text className="font-mono text-normal">/etc/nginx/nginx.conf</Text>
      </Card>
    </CardGrid>
  );
}

function Fields() {
  const auth = useSample<"password" | "key" | "none">("key");
  const folder = useSample<string | null>("home");
  const query = useSample("web");
  const metrics = useSample(true);
  return (
    <SectionCard title="Connection" icon={ServerIcon} bodyClassName="gap-3 p-3">
      <FormRow label="Address" hint="A name or an IP address">
        <Input placeholder="192.168.1.10" />
      </FormRow>
      <FormRow label="Port" error="Use a number from 1 to 65535">
        <Input defaultValue="99999" keyboardType="number-pad" />
      </FormRow>
      <FormRow label="Password">
        <PasswordInput defaultValue="hunter2" />
      </FormRow>
      <FormRow label="Sign in with">
        <Segmented
          {...auth}
          options={[
            { value: "password", label: "Password" },
            { value: "key", label: "Key", icon: KeyIcon },
            { value: "none", label: "None" },
          ]}
        />
      </FormRow>
      <FormRow label="Folder">
        <Select {...folder} options={FOLDERS} />
      </FormRow>
      <FormRow label="Jump host">
        <Select
          value={null}
          onChange={none}
          options={FOLDERS}
          placeholder="None"
          disabled
        />
      </FormRow>
      <SearchBox value={query.value} onChangeText={query.onChange} />
      <Row>
        <Switch
          checked={metrics.value}
          onChange={metrics.onChange}
          accessibilityLabel="Metrics"
        />
        <Switch checked={false} onChange={none} accessibilityLabel="Off" />
        <Switch checked disabled onChange={none} accessibilityLabel="Locked" />
        <Checkbox checked onChange={none} accessibilityLabel="All" />
        <Checkbox checked="mixed" onChange={none} accessibilityLabel="Some" />
        <Checkbox checked={false} onChange={none} accessibilityLabel="None" />
        <Checkbox checked disabled onChange={none} accessibilityLabel="Fixed" />
      </Row>
      <FormActions>
        <Button>Save</Button>
        <Button variant="normal">Test</Button>
      </FormActions>
    </SectionCard>
  );
}

function Settings() {
  const density = useSample("comfortable");
  const lock = useSample(true);
  return (
    <>
      <SectionCard
        title="Look"
        icon={GearIcon}
        docs="mobile"
        hint="Only on this phone"
      >
        <ChoiceRow
          label="Density"
          {...density}
          options={[
            { value: "comfortable", label: "Comfortable" },
            { value: "compact", label: "Compact" },
          ]}
        />
        <SettingRow
          label="App lock"
          description="Asks for the PIN or your face when the app opens"
          badge="New"
        >
          <Switch
            checked={lock.value}
            onChange={lock.onChange}
            accessibilityLabel="App lock"
          />
        </SettingRow>
        <SettingRow label="Lock now">
          <Button size="sm" variant="normal">
            Lock
          </Button>
        </SettingRow>
        <SettingsLinkRow
          label="Notifications"
          icon={BellIcon}
          value="3 on"
          onPress={none}
        />
        <SettingsLinkRow
          label="Remove account"
          description="Deletes the copy on this phone"
          icon={TrashIcon}
          destructive
          onPress={none}
        />
      </SectionCard>
      <AdvancedBlock defaultOpen>
        <SettingRow label="Keep connections open">
          <Switch checked onChange={none} accessibilityLabel="Keep" />
        </SettingRow>
        <FormRow label="Keepalive" hint="Seconds">
          <Input defaultValue="30" />
        </FormRow>
      </AdvancedBlock>
      <AccordionSection label="Environment">{null}</AccordionSection>
      <SectionCard
        title="Backup"
        icon={DatabaseIcon}
        bodyClassName="p-3"
        footer={<Button size="sm">Back up now</Button>}
      >
        <Text className="text-normal text-fg-dim">Last one yesterday</Text>
      </SectionCard>
    </>
  );
}

function Lists() {
  return (
    <>
      <List>
        <ListGroup count={3}>Production</ListGroup>
        <ListRow
          title="web-1"
          meta="root@10.0.0.4"
          tone="ok"
          menu={MENU}
          onPress={none}
          badges={<Badge variant="accent">Docker</Badge>}
        />
        <ListRow
          title="web-2"
          meta="root@10.0.0.5"
          tone="error"
          selected
          menu={MENU}
          onPress={none}
        />
        <ListRow
          title="A server with a very long name that does not fit"
          meta="deploy@build.internal.example.com"
          tone="warn"
          menu={MENU}
          onPress={none}
          badges={<Badge variant="warn">Update</Badge>}
        />
        <ListGroup count={1}>Home</ListGroup>
        <ListRow
          title="nas"
          icon={<DatabaseIcon />}
          tone="off"
          dimmed
          onPress={none}
          trailing={<Text className="text-small text-fg-dim">2 days</Text>}
          actions={
            <>
              <Button size="sm" variant="normal">
                Wake
              </Button>
              <Button size="sm" variant="ghost">
                Hide
              </Button>
            </>
          }
        />
      </List>
      <Table
        label="Processes"
        selected="2"
        onRowPress={none}
        rowKey={(row) => row.pid}
        rows={[
          { pid: "1", name: "systemd", cpu: "0.1%" },
          { pid: "2", name: "postgres", cpu: "12.4%" },
          { pid: "3", name: "nginx", cpu: "3.0%" },
        ]}
        columns={[
          { id: "name", label: "Name", render: (row) => row.name },
          { id: "pid", label: "PID", width: 48, render: (row) => row.pid },
          {
            id: "cpu",
            label: "CPU",
            width: 64,
            align: "right",
            render: (row) => row.cpu,
          },
        ]}
      />
    </>
  );
}

function Cards() {
  return (
    <CardGrid>
      <Card
        title="web-1"
        icon={ServerIcon}
        actions={<IconButton icon={TerminalIcon} label="Open terminal" />}
        footer={<Text className="text-small text-fg-dim">Up 12 days</Text>}
      >
        <Meter label="CPU" percent={42} />
        <Meter label="Memory" percent={81} value="6.5 of 8 GB" />
        <Meter label="Disk" percent={96} />
        <Meter label="Swap" percent={null} />
      </Card>
      <Card title="States" icon={PlayIcon}>
        <Row>
          <Badge>Neutral</Badge>
          <Badge variant="accent">Accent</Badge>
          <Badge variant="ok">Running</Badge>
          <Badge variant="warn">Paused</Badge>
          <Badge variant="error">Failed</Badge>
        </Row>
        <Row>
          <StatusDot tone="ok" />
          <StatusDot tone="warn" />
          <StatusDot tone="error" />
          <StatusDot tone="accent" />
          <StatusDot tone="off" />
        </Row>
        <ProgressBar label="Copying" percent={35} />
        <ProgressBar label="Working" percent={null} />
        <SeekBar
          label="Position"
          position={20_000}
          duration={60_000}
          format={(ms) => `${ms / 1000} s`}
          onSeek={() => {}}
        />
        <DataValues
          values={[
            {
              shape: "bars",
              items: [
                { label: "CPU", value: 0.42 },
                { label: "RAM", value: 0.93 },
              ],
            },
            { shape: "badge", label: "Synced", tone: "good" },
            { shape: "text", text: "2 min ago" },
          ]}
        />
      </Card>
      <Card title="Alerts" icon={BellIcon} loading />
      <Card title="Snippets" icon={CopyIcon} bodyClassName="">
        <EmptyState
          icon={CopyIcon}
          title="No snippets yet"
          hint="Save commands you run often"
          action={<AddButton>Add snippet</AddButton>}
        />
      </Card>
      <LoadingState compact label="Loading more" />
    </CardGrid>
  );
}

function Form() {
  const top = useTopInset();
  const side = useSideInsets();
  return (
    <Pane
      tone="frame"
      className="flex-1"
      style={{ paddingTop: top, paddingRight: side.right }}
    >
      <FormPage
        title="Edit web-1"
        actions={
          <>
            <Button>Save</Button>
            <Button variant="normal">Test</Button>
          </>
        }
        status={<Badge variant="error">2 problems</Badge>}
        end={
          <>
            <IconButton icon={TrashIcon} label="Delete" variant="danger" />
            <Button variant="normal" onPress={() => router.back()}>
              Cancel
            </Button>
          </>
        }
      >
        <SectionCard
          title="General"
          icon={ServerIcon}
          bodyClassName="gap-3 p-3"
        >
          <FormRow label="Name">
            <Input defaultValue="web-1" />
          </FormRow>
          <FormRow label="Address" error="Enter an address">
            <Input />
          </FormRow>
        </SectionCard>
        <AdvancedBlock>{null}</AdvancedBlock>
      </FormPage>
    </Pane>
  );
}

function Pages() {
  const tab = useSample<"files" | "docker" | "ports">("files");
  const pin = useSample("12");
  return (
    <Screen
      title="web-1"
      subtitle="root@10.0.0.4"
      onBack={() => router.back()}
      headerRight={
        <>
          <IconButton icon={SyncIcon} label="Refresh" />
          <AddButton iconOnly>Add file</AddButton>
        </>
      }
    >
      <Tabs
        {...tab}
        options={[
          { id: "files", label: "Files" },
          { id: "docker", label: "Docker" },
          { id: "ports", label: "Ports" },
        ]}
      />
      <ActionRow end={<IconButton icon={GearIcon} label="Options" />}>
        <AddButton>New folder</AddButton>
        <Button variant="normal">Upload</Button>
      </ActionRow>
      <View className="h-touch flex-row">
        <Pane className="flex-1 justify-center px-3">
          <Text className="text-normal">Content</Text>
        </Pane>
        <Pane edge="left" tone="frame" className="flex-1 justify-center px-3">
          <Text className="text-normal">Frame</Text>
        </Pane>
      </View>
      <Pane edge="top" className="flex-1 items-center justify-center">
        <PinPad {...pin} onBiometric={none} />
      </Pane>
    </Screen>
  );
}

function OpenSheet() {
  return (
    <Page title="Sheet">
      <Settings />
      <Sheet
        visible
        onClose={() => router.back()}
        title="Folder"
        description="Where web-1 is listed"
        toolbar={<SearchBox value="" onChangeText={none} />}
        footer={
          <View className="flex-row gap-2">
            <Button variant="normal" className="flex-1">
              Cancel
            </Button>
            <Button className="flex-1">Move</Button>
          </View>
        }
      >
        {FOLDERS.map((f) => (
          <SheetRow
            key={f.value}
            label={f.label}
            description={f.description}
            icon={<ServerIcon />}
            selected={f.value === "home"}
            onPress={none}
          />
        ))}
        <SheetRow label="Read only folder" disabled onPress={none} />
        <SheetRow label="Remove from folder" destructive onPress={none} />
      </Sheet>
    </Page>
  );
}

function OpenConfirm() {
  const confirm = useConfirm();
  useEffect(() => {
    void confirm({
      title: "Delete web-1?",
      description: "Its saved password and history go with it.",
    });
  }, [confirm]);
  return (
    <Page title="Confirm">
      <Lists />
    </Page>
  );
}

function Floats() {
  const shadow = useFloatShadow("dialog");
  useEffect(() => {
    // After the toaster is there to show it.
    const timer = setTimeout(
      () =>
        sonnerToast.success("Copied 3 files", {
          description: "To /var/www on web-1",
          duration: Infinity,
        }),
      500,
    );
    return () => {
      clearTimeout(timer);
      sonnerToast.dismiss();
    };
  }, []);
  return (
    <Page title="Menu and toast">
      <View className="w-side-list gap-3">
        <MenuPanel items={MENU} onPick={none} />
        <MenuPanel
          items={[
            { id: "name", label: "Name", checked: true, onPress: none },
            { id: "size", label: "Size", onPress: none },
          ]}
          onPick={none}
        />
        <FloatBox className="p-3" style={shadow}>
          <Text className="text-normal">A dialog shadow</Text>
        </FloatBox>
      </View>
      <Toaster />
    </Page>
  );
}

/** The rows of tools and keys around a terminal, an editor and a desktop. */
function SessionTools() {
  const [tab, setTab] = useState("web-1");
  return (
    <Screen title="Session tools" onBack={() => router.back()}>
      <View style={{ height: TOOL_ROW_HEIGHT }}>
        <RemoteKeyStrip
          keyboardOpen={false}
          onKeyboard={none}
          send={none}
          onSettings={none}
        />
      </View>
      <Pane edge="bottom" className="flex-1">
        <RemoteCover title="Connection failed" detail="web-1 did not answer">
          <Button onPress={none}>Retry</Button>
        </RemoteCover>
      </Pane>
      <Notice tone="warn" actions={<Button size="xs">Reconnect now</Button>}>
        Reconnecting in 4s | try 2
      </Notice>
      <View className="flex-1 flex-row">
        <Pane className="flex-1">
          <TableHead
            columns={[
              { id: "name", label: "Name" },
              { id: "size", label: "Size", width: 90 },
            ]}
            sort={{ by: "name", order: "asc" }}
            onSort={none}
          />
          <FloatBox className="absolute bottom-4 right-4">
            <IconButton icon={ChevronDownIcon} label="Scroll to bottom" />
          </FloatBox>
        </Pane>
        <DragHandle />
        <Pane className="flex-1 flex-row flex-wrap content-start gap-1 p-3">
          <KeyCap label="Esc" size="small" />
          <KeyCap label="Tab" />
          <KeyCap label="Ctrl" active />
          <KeyCap label="Alt" active locked />
          <KeyCap label="Home" size="large" more />
        </Pane>
      </View>
      <ToolRow
        edge="top"
        end={<IconButton icon={ServerIcon} label="Connections" />}
      >
        {["web-1", "docker", "db-main"].map((name) => (
          <ToolTab
            key={name}
            label={name}
            icon={TerminalIcon}
            active={name === tab}
            onPress={() => setTab(name)}
            onClose={none}
            closeLabel="Close"
          />
        ))}
        <ToolDivider />
        <IconButton icon={PlusIcon} label="New" />
      </ToolRow>
    </Screen>
  );
}

function HostKeyPrompt() {
  const key = {
    ip: "10.0.0.11",
    port: 22,
    hostname: "web-1",
    keyType: "ssh-ed25519",
    algorithm: "sha256",
    fingerprint: "SHA256:Zk3nWq0uV1c2x8Yt5Rr7mJ4bL6hD9fG0sA2eP1iKoTg",
    oldFingerprint: "SHA256:p7QvE1mXc4Jt9Lw2Nf6Rb0Hs3Yd8Ua5Gk1Zi4Vo7TnM",
  };
  return (
    <Page title="Host key">
      <HostKeyVerificationDialog
        visible
        scenario="changed"
        data={key}
        onAccept={none}
        onReject={() => router.back()}
      />
    </Page>
  );
}

function LoginPrompt() {
  return (
    <Page title="Login">
      <SSHAuthDialog
        visible
        reason="auth_failed"
        hostInfo={PROMPT_HOST}
        onSubmit={none}
        onCancel={() => router.back()}
      />
    </Page>
  );
}

const PROMPT_HOST = {
  name: "web-1",
  ip: "10.0.0.11",
  port: 22,
  username: "admin",
};

const PROMPTS: Record<string, React.ReactElement> = {
  "Two-factor": (
    <TOTPDialog
      visible
      onSubmit={none}
      onCancel={() => router.back()}
      prompt="Verification code:"
    />
  ),
  Passphrase: (
    <PassphraseDialog
      visible
      hostInfo={PROMPT_HOST}
      onSubmit={none}
      onCancel={() => router.back()}
    />
  ),
  Tailscale: (
    <TailscaleCheckDialog
      visible
      url="https://login.tailscale.com/a/1f2e3d4c5b"
      message="This host asks for a check in Tailscale before it lets you in."
      onCancel={() => router.back()}
    />
  ),
  Warpgate: (
    <WarpgateDialog
      visible
      url="https://warpgate.example.com/@warpgate#/login/9f2c"
      securityKey="4821"
      onContinue={none}
      onCancel={() => router.back()}
    />
  ),
};

function Page({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Screen title={title} onBack={() => router.back()}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 gap-3 p-3">{children}</View>
      </ScrollView>
    </Screen>
  );
}

const PAGES: (() => React.ReactElement)[] = [
  () => (
    <Page title="Buttons and text">
      <Buttons />
    </Page>
  ),
  () => (
    <Page title="Fields">
      <Fields />
    </Page>
  ),
  () => (
    <Page title="Settings">
      <Settings />
    </Page>
  ),
  () => (
    <Page title="Lists">
      <Lists />
    </Page>
  ),
  () => (
    <Page title="Cards">
      <Cards />
    </Page>
  ),
  Form,
  Pages,
  OpenSheet,
  OpenConfirm,
  Floats,
  SessionTools,
  HostKeyPrompt,
  LoginPrompt,
  ...Object.entries(PROMPTS).map(
    ([title, prompt]) =>
      function Prompt() {
        return <Page title={title}>{prompt}</Page>;
      },
  ),
];

export const GALLERY_PAGES = PAGES.length;

export function Gallery({ page }: { page: number }) {
  const Shown = PAGES[page - 1] ?? PAGES[0];
  return <Shown key={page} />;
}
