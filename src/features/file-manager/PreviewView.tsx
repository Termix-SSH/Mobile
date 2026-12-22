import { Platform } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { webFill, WebView } from "@/ui/web-view";
import { LinkExternalIcon, ShareAndroidIcon } from "@/ui/icons";
import { IconButton, InlineView, Surface } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toUserMessage } from "@/core/errors";
import { toast } from "@/utils/toast";
import { openWith, shareFile } from "./transfers/device";
import { isImageFile, isPdfFile, isVideoFile } from "./utils/fileUtils";
import { t } from "@/i18n";

export type PreviewKind = "image" | "video" | "pdf";

/** What the phone can show itself. Android has no PDF view, so PDFs go to another app there. */
export function previewKind(name: string): PreviewKind | null {
  if (isImageFile(name)) return "image";
  if (isVideoFile(name)) return "video";
  if (isPdfFile(name) && Platform.OS === "ios") return "pdf";
  return null;
}

const fileUri = (path: string) =>
  path.startsWith("file://") ? path : `file://${encodeURI(path)}`;

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return (
    <VideoView
      player={player}
      style={{ flex: 1 }}
      contentFit="contain"
      nativeControls
      allowsPictureInPicture={false}
    />
  );
}

/** A downloaded file shown in the app, with share and open with. */
export function PreviewView({
  open,
  name,
  localPath,
  kind,
  onClose,
}: {
  open: boolean;
  name: string;
  localPath: string;
  kind: PreviewKind;
  onClose: () => void;
}) {
  const background = useThemeColor()("content");
  const uri = fileUri(localPath);
  const run = (fn: () => Promise<void>) => () =>
    void fn().catch((e) =>
      toast.error(
        toUserMessage(e, t("fileManager.previewView.couldNotOpenIt")),
      ),
    );

  return (
    <InlineView
      open={open}
      onClose={onClose}
      title={name}
      bare
      scroll={false}
      actions={
        <>
          <IconButton
            icon={LinkExternalIcon}
            label={t("fileManager.previewView.openWith")}
            onPress={run(() => openWith(localPath, name))}
          />
          <IconButton
            icon={ShareAndroidIcon}
            label={t("fileManager.previewView.share")}
            onPress={run(() => shareFile(localPath, name))}
          />
        </>
      }
    >
      <Surface className="flex-1">
        {kind === "image" ? (
          <Image
            source={{ uri }}
            style={{ flex: 1 }}
            contentFit="contain"
            accessibilityLabel={name}
          />
        ) : kind === "video" ? (
          <Video uri={uri} />
        ) : (
          <WebView
            source={{ uri }}
            originWhitelist={["file://*"]}
            allowFileAccess
            allowingReadAccessToURL={uri.slice(0, uri.lastIndexOf("/") + 1)}
            style={webFill(background)}
          />
        )}
      </Surface>
    </InlineView>
  );
}
