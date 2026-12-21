import { Zap } from "lucide-react-native";
import type { FeatureDef } from "@/core/features/types";
import { wakeHostSection } from "./host-section";
import { sendWake } from "./wake";
import { t } from "@/i18n";

export { sendWake, wakeRoute } from "./wake";

export const wakeOnLanFeature: FeatureDef = {
  id: "wake-on-lan",
  plugins: ["wake-on-lan"],
  // Its pages open from the server.
  replacesViews: [],
  title: t("wakeOnLan.register.wakeOnLan"),
  source: "native",
  requires: { plugin: "wake-on-lan" },
  availableOn: ["local", "server"],
  hostActions: [
    {
      id: "wake-on-lan.wake",
      label: t("wakeOnLan.register.wakeOnLan"),
      icon: Zap,
      group: "manage",
      order: 10,
      isAvailable: (host) => !!host.macAddress,
      run: async (host, ctx) => {
        ctx.close();
        await sendWake(host, ctx);
      },
    },
  ],
  // A server with the plugin sends its own host settings, MAC address included.
  hostEditorSections: ({ client }) =>
    client?.isPluginApi() ? [] : [wakeHostSection],
};
