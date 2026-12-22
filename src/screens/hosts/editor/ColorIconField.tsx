import { View } from "react-native";
import { Field, LOOK_COLORS, LOOK_ICONS, Swatch } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { t } from "@/i18n";

const HOST_ICONS = [
  "server",
  "server-cog",
  "database",
  "cloud",
  "container",
  "box",
  "hard-drive",
  "router",
  "network",
  "wifi",
  "globe",
  "monitor",
  "terminal",
  "cpu",
  "shield",
  "lock",
  "home",
  "building",
  "code",
  "git-branch",
  "rocket",
  "flask",
  "zap",
  "smartphone",
];

// Several ids share a drawing, as in core. Show each drawing once.
const SHOWN_ICONS = HOST_ICONS.filter(
  (id, i) =>
    HOST_ICONS.findIndex((other) => LOOK_ICONS[other] === LOOK_ICONS[id]) === i,
);

export function ColorIconField({
  color: value,
  icon,
  onChange,
}: {
  color: string | null;
  icon: string | null;
  onChange: (patch: { color?: string | null; icon?: string | null }) => void;
}) {
  const color = useThemeColor();
  const muted = color("fg-dim");
  const tint = value ?? color("fg");
  return (
    <View className="gap-3">
      <Field label={t("hosts.editor.colorIconField.color")}>
        <View className="flex-row flex-wrap gap-2">
          <Swatch
            label={t("hosts.editor.colorIconField.noColor")}
            selected={value === null}
            onPress={() => onChange({ color: null })}
          />
          {LOOK_COLORS.map((c) => (
            <Swatch
              key={c}
              color={c}
              label={t("hosts.editor.colorIconField.color2", { c })}
              selected={value === c}
              onPress={() => onChange({ color: c })}
            />
          ))}
        </View>
      </Field>
      <Field label={t("hosts.editor.colorIconField.icon")}>
        <View className="flex-row flex-wrap gap-2">
          <Swatch
            label={t("hosts.editor.colorIconField.noIcon")}
            selected={icon === null}
            onPress={() => onChange({ icon: null })}
          >
            {t("hosts.editor.colorIconField.none")}
          </Swatch>
          {SHOWN_ICONS.map((name) => {
            const Icon = LOOK_ICONS[name];
            const selected = !!icon && LOOK_ICONS[icon] === Icon;
            return (
              <Swatch
                key={name}
                label={t("hosts.editor.colorIconField.icon2", { name })}
                selected={selected}
                onPress={() => onChange({ icon: name })}
              >
                <Icon color={selected ? tint : muted} />
              </Swatch>
            );
          })}
        </View>
      </Field>
    </View>
  );
}
