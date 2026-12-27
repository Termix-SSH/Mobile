import { Asset } from "expo-asset";
import { loadGuacamoleAssets } from "@/features/remote-desktop/loadGuacamoleAssets";
import { loadXtermAssets } from "@/features/terminal/loadXtermAssets";
import { readLocalText } from "@/utils/localFile";
import type { RecordingFormat } from "@/core/api/modules/recordings";

const inScript = (code: string) =>
  `<script>${code.replace(/<\/script/gi, "<\\/script")}</script>`;

/** The page a recording plays in. The app hands it every byte it needs. */
export function playerPage(parts: {
  library: string;
  player: string;
  css: string;
  background: string;
}): string {
  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=6">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:">
<style>${parts.css}</style>
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;background:${parts.background}}
body{display:flex;align-items:center;justify-content:center}
#room{flex:none}
.xterm-viewport{overflow:hidden!important}</style>
</head><body><div id="room"></div>${inScript(parts.library)}${inScript(parts.player)}</body></html>`;
}

let player: Promise<string> | null = null;

function loadPlayer(): Promise<string> {
  player ??= (async () => {
    const [asset] = await Asset.loadAsync([
      require("../../../assets/recording/player.js.html"),
    ]);
    return readLocalText(asset.localUri ?? asset.uri);
  })();
  player.catch(() => {
    player = null;
  });
  return player;
}

/** Loads what the recording needs, and nothing of the other kind. */
export async function loadPlayerPage(
  format: RecordingFormat | null,
  background: string,
): Promise<string> {
  const script = await loadPlayer();
  if (format === "guacamole") {
    const library = await loadGuacamoleAssets();
    return playerPage({ library, player: script, css: "", background });
  }
  const { xtermJs, xtermCss } = await loadXtermAssets(false);
  return playerPage({
    library: xtermJs,
    player: script,
    css: xtermCss,
    background,
  });
}
