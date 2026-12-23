import { FileDirectoryIcon } from "@/ui/icons";
import type { RemoteFilesProtocol } from "@/core/api/modules/files";
import type { FeatureDef, FeatureRequirement } from "@/core/features/types";
import { t } from "@/i18n";
import { REMOTE_FILES } from "./remote";
import { remoteFilesSection } from "./remote-section";

export const REMOTE_FILES_TAB = "remotefiles";

/** A server that speaks these protocols. */
export const REMOTE_FILES_NEEDS: FeatureRequirement = {
  plugin: "file-manager",
  builtInOnly: true,
};

/**
 * Two features per protocol: opening it shows on every account, so one without
 * a server says why it can't, and editing it shows only where it can work.
 */
function remoteFeatures(
  protocol: RemoteFilesProtocol,
  order: number,
): FeatureDef[] {
  const { label, toggle } = REMOTE_FILES[protocol];
  const on: NonNullable<FeatureDef["hostBadges"]>[number]["show"] = (host) =>
    !!host[toggle];
  return [
    {
      id: `file-manager.${protocol}`,
      plugins: ["file-manager"],
      title: label,
      source: "native",
      availableOn: ["local", "server"],
      requires: REMOTE_FILES_NEEDS,
      hostActions: [
        {
          id: `file-manager.${protocol}.open`,
          label: t("fileManager.register.filesOver", { protocol: label }),
          icon: FileDirectoryIcon,
          group: "connect",
          order: 21 + order,
          isAvailable: (host) => !!host[toggle],
          run: (_host, ctx) =>
            ctx.openSession(REMOTE_FILES_TAB, { remoteProtocol: protocol }),
        },
      ],
      hostBadges: [{ label, order: 40 + order, show: on }],
      hostFilters: [
        {
          group: "protocol",
          value: protocol,
          label,
          order: 40 + order,
          matches: (host) => !!host[toggle],
        },
      ],
    },
    {
      id: `file-manager.${protocol}.editor`,
      plugins: ["file-manager"],
      title: label,
      source: "native",
      requires: REMOTE_FILES_NEEDS,
      hostToggles: [
        {
          key: toggle,
          label,
          description: t("fileManager.register.filesThroughTheServer"),
          group: "protocol",
          order: 40 + order,
        },
      ],
      hostEditorSections: [remoteFilesSection(protocol, 40 + order)],
    },
  ];
}

export const remoteFilesFeatures: FeatureDef[] = [
  ...remoteFeatures("ftp", 0),
  ...remoteFeatures("webdav", 1),
  ...remoteFeatures("smb", 2),
];
