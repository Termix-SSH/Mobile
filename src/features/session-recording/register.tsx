import { router } from "expo-router";
import { DeviceCameraVideoIcon } from "@/ui/icons";
import type { FeatureDef } from "@/core/features/types";
import { t } from "@/i18n";

/** Recorded sessions on the server, to watch on the phone. */
export const sessionRecordingFeature: FeatureDef = {
  id: "session-recording",
  plugins: ["session-recording"],
  // Older servers have a plugin with a page of its own.
  replacesViews: [],
  title: t("sessionRecording.title"),
  source: "native",
  requires: { plugin: "session-recording", builtInOnly: true },
  availableOn: ["server"],
  hostActions: [
    {
      id: "session-recording.host",
      label: t("sessionRecording.title"),
      icon: DeviceCameraVideoIcon,
      group: "manage",
      order: 56,
      isAvailable: () => true,
      run: (host, ctx) => {
        ctx.close();
        router.push({
          pathname: "/tabs/settings/Recordings" as never,
          params: { hostId: String(host.id) },
        });
      },
    },
  ],
  tools: [
    {
      id: "session-recording",
      label: t("sessionRecording.title"),
      description: t("sessionRecording.description"),
      icon: DeviceCameraVideoIcon,
      order: 72,
      href: "/tabs/settings/Recordings",
    },
  ],
};
