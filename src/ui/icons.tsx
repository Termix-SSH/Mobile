import { type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SIZES } from "@/constants/tokens";
import { useThemeColor } from "@/contexts/ThemeContext";
import { ICON_PATHS, type IconName } from "./icon-paths";

/**
 * The icons Termix draws, from GitHub's Octicons (MIT), with the same meaning
 * to icon pairs as core. Import icons from here, never from a package. Add one
 * by adding its line below and running npm run sync:icons. Lucide is only for
 * plugins' manifest icons, in the plugin area.
 */

export interface IconProps {
  /** Defaults to the icon token. */
  size?: number;
  /** Defaults to the theme's text color. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

const MIRROR: ViewStyle = { transform: [{ scaleX: -1 }] };

export type IconComponent = (props: IconProps) => React.ReactElement;

/** `mirrored` is for icons that point at the other side in our layout. */
function octicon(name: IconName, mirrored = false): IconComponent {
  function Octicon({ size = SIZES.icon, color, style }: IconProps) {
    const themeColor = useThemeColor();
    const fill = color ?? themeColor("fg");
    const icon = ICON_PATHS[name];
    // The bigger drawing has finer lines, for the sizes that can show them.
    const box = size >= 24 && icon[24] ? 24 : 16;
    const paths = box === 24 ? icon[24]! : icon[16];
    return (
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${box} ${box}`}
        style={mirrored ? [style, MIRROR] : style}
      >
        {paths.map(({ d, evenOdd }) => (
          <Path
            key={d}
            d={d}
            fill={fill}
            fillRule={evenOdd ? "evenodd" : "nonzero"}
          />
        ))}
      </Svg>
    );
  }
  Octicon.displayName = name;
  return Octicon;
}

export const AlertIcon = octicon("alert");
export const AppsIcon = octicon("apps");
export const ArrowDownIcon = octicon("arrow-down");
export const ArrowLeftIcon = octicon("arrow-left");
export const ArrowRightIcon = octicon("arrow-right");
export const ArrowSwitchIcon = octicon("arrow-switch");
export const ArrowUpIcon = octicon("arrow-up");
export const BeakerIcon = octicon("beaker");
export const BellIcon = octicon("bell");
export const BookmarkIcon = octicon("bookmark");
export const BriefcaseIcon = octicon("briefcase");
export const BroadcastIcon = octicon("broadcast");
export const BugIcon = octicon("bug");
export const CalendarIcon = octicon("calendar");
export const CheckIcon = octicon("check");
export const CheckCircleIcon = octicon("check-circle");
export const CheckboxIcon = octicon("checkbox");
export const ChecklistIcon = octicon("checklist");
export const ChevronDownIcon = octicon("chevron-down");
export const ChevronLeftIcon = octicon("chevron-left");
export const ChevronRightIcon = octicon("chevron-right");
export const ChevronUpIcon = octicon("chevron-up");
export const CircleIcon = octicon("circle");
export const CircleSlashIcon = octicon("circle-slash");
export const ClockIcon = octicon("clock");
export const CloudIcon = octicon("cloud");
export const CloudOfflineIcon = octicon("cloud-offline");
export const CodeIcon = octicon("code");
export const CodeSquareIcon = octicon("code-square");
export const ColumnsIcon = octicon("columns");
export const CommandPaletteIcon = octicon("command-palette");
export const CommentDiscussionIcon = octicon("comment-discussion");
export const ContainerIcon = octicon("container");
export const CopyIcon = octicon("copy");
export const CpuIcon = octicon("cpu");
export const CrosshairsIcon = octicon("crosshairs");
export const CursorIcon = octicon("cursor");
export const DashIcon = octicon("dash");
export const DatabaseIcon = octicon("database");
export const DeviceCameraIcon = octicon("device-camera");
export const DeviceDesktopIcon = octicon("device-desktop");
export const DeviceMobileIcon = octicon("device-mobile");
export const DiffIcon = octicon("diff");
export const DownloadIcon = octicon("download");
export const DuplicateIcon = octicon("duplicate");
export const EyeIcon = octicon("eye");
export const EyeClosedIcon = octicon("eye-closed");
export const FileIcon = octicon("file");
export const FileAddedIcon = octicon("file-added");
export const FileDirectoryIcon = octicon("file-directory");
export const FileDirectoryFillIcon = octicon("file-directory-fill");
export const FileDirectoryOpenFillIcon = octicon("file-directory-open-fill");
export const FileDirectorySymlinkIcon = octicon("file-directory-symlink");
export const FileMovedIcon = octicon("file-moved");
export const FilterIcon = octicon("filter");
export const FlagIcon = octicon("flag");
export const FlameIcon = octicon("flame");
export const GearIcon = octicon("gear");
export const GitBranchIcon = octicon("git-branch");
export const GitMergeIcon = octicon("git-merge");
export const GlobeIcon = octicon("globe");
export const GrabberIcon = octicon("grabber");
export const HistoryIcon = octicon("history");
export const HomeIcon = octicon("home");
export const ImageIcon = octicon("image");
export const InfoIcon = octicon("info");
export const KebabHorizontalIcon = octicon("kebab-horizontal");
export const KeyIcon = octicon("key");
export const LinkIcon = octicon("link");
export const LinkExternalIcon = octicon("link-external");
export const ListUnorderedIcon = octicon("list-unordered");
export const LockIcon = octicon("lock");
export const LogIcon = octicon("log");
export const MailIcon = octicon("mail");
export const MeterIcon = octicon("meter");
export const NoteIcon = octicon("note");
export const OrganizationIcon = octicon("organization");
export const PackageIcon = octicon("package");
export const PaintbrushIcon = octicon("paintbrush");
export const PasskeyFillIcon = octicon("passkey-fill");
export const PasteIcon = octicon("paste");
export const PauseIcon = octicon("pause");
export const PencilIcon = octicon("pencil");
export const PeopleIcon = octicon("people");
export const PersonIcon = octicon("person");
export const PinIcon = octicon("pin");
export const PinFillIcon = octicon("pin-fill");
export const PinSlashIcon = octicon("pin-slash");
export const PlayIcon = octicon("play");
export const PlugIcon = octicon("plug");
export const PlusIcon = octicon("plus");
export const PulseIcon = octicon("pulse");
export const QuestionIcon = octicon("question");
export const RocketIcon = octicon("rocket");
export const RowsIcon = octicon("rows");
export const RssIcon = octicon("rss");
export const SearchIcon = octicon("search");
export const ServerIcon = octicon("server");
export const ShareAndroidIcon = octicon("share-android");
export const ShieldIcon = octicon("shield");
export const ShieldCheckIcon = octicon("shield-check");
export const ShieldSlashIcon = octicon("shield-slash");
export const ShieldXIcon = octicon("shield-x");
export const SidebarCollapseIcon = octicon("sidebar-collapse", true);
export const SidebarExpandIcon = octicon("sidebar-expand", true);
export const SignOutIcon = octicon("sign-out");
export const SlidersIcon = octicon("sliders");
export const SortDescIcon = octicon("sort-desc");
export const SparkleIcon = octicon("sparkle");
export const SquareIcon = octicon("square");
export const StackIcon = octicon("stack");
export const StarIcon = octicon("star");
export const StopwatchIcon = octicon("stopwatch");
export const SunIcon = octicon("sun");
export const SyncIcon = octicon("sync");
export const TagIcon = octicon("tag");
export const TerminalIcon = octicon("terminal");
export const ToolsIcon = octicon("tools");
export const TrashIcon = octicon("trash");
export const TypographyIcon = octicon("typography");
export const UndoIcon = octicon("undo");
export const UnfoldIcon = octicon("unfold");
export const UnlinkIcon = octicon("unlink");
export const UploadIcon = octicon("upload");
export const WrapIcon = octicon("wrap");
export const XIcon = octicon("x");
export const XCircleIcon = octicon("x-circle");
export const ZapIcon = octicon("zap");
export const ZoomInIcon = octicon("zoom-in");
export const ZoomOutIcon = octicon("zoom-out");
