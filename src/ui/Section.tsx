import { LINE_WIDTH } from "@/constants/tokens";
import { View } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { type IconComponent } from "@/ui/icons";
import { CARD_BOX, Rows } from "./Card";
import { DocsLink } from "./DocsLink";
import { PaddedBox, paddingOf } from "./row";
import { Text } from "./Text";

/** A heading over a group that is not a card of its own. */
export function SectionLabel({
  children,
  hint,
  icon,
  className,
}: {
  children: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={`mb-2 gap-1 ${className ?? ""}`}>
      <View className="flex-row items-center gap-2">
        {icon}
        <Text
          weight="strong"
          accessibilityRole="header"
          className="text-normal"
        >
          {children}
        </Text>
      </View>
      {hint ? <Text className="text-small text-fg-dim">{hint}</Text> : null}
    </View>
  );
}

/**
 * The one form section: a card with its icon and title, then its rows under a
 * line. Rows reach the card's sides, anything else keeps the padding.
 */
export function SectionCard({
  title,
  hint,
  icon,
  actions,
  docs,
  footer,
  children,
  bodyClassName = "px-3",
  className,
}: {
  /** Left out when the page title already says it. */
  title?: string;
  hint?: string;
  icon?: IconComponent | React.ReactNode;
  /** Buttons at the right of the header. */
  actions?: React.ReactNode;
  /** A docs page, shown as the help button in the header. */
  docs?: string;
  /** A row under the body, like Save for this section alone. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
  /** Padding inside the card. Forms want "gap-3 p-3". */
  bodyClassName?: string;
  className?: string;
}) {
  const color = useThemeColor();
  const Icon = typeof icon === "function" ? (icon as IconComponent) : null;
  // Only the default padding is one rows know how to reach through.
  const padded = paddingOf(bodyClassName);
  return (
    <View className={`${CARD_BOX} ${className ?? ""}`}>
      <Rows>
        {title ? (
          <View className="min-h-touch flex-row items-center gap-2 border-b border-line px-3 py-2">
            {Icon ? (
              <Icon color={color("fg-dim")} />
            ) : (
              (icon as React.ReactNode)
            )}
            <View className="min-w-0 flex-1">
              <Text
                weight="strong"
                accessibilityRole="header"
                className="text-normal"
              >
                {title}
              </Text>
              {hint ? (
                <Text className="text-small text-fg-dim">{hint}</Text>
              ) : null}
            </View>
            {actions || docs ? (
              <View className="-my-2 -mr-2 shrink-0 flex-row items-center gap-1">
                {actions}
                {docs ? <DocsLink page={docs} /> : null}
              </View>
            ) : null}
          </View>
        ) : null}
        {/* The footer's line lies on the last row's, so there is only one. */}
        {children ? (
          <View
            className={bodyClassName}
            style={footer ? { marginBottom: -LINE_WIDTH } : undefined}
          >
            <PaddedBox.Provider value={padded}>{children}</PaddedBox.Provider>
          </View>
        ) : null}
        {footer ? (
          <View className="flex-row items-center gap-2 border-b border-t border-line px-3 py-2">
            {footer}
          </View>
        ) : null}
      </Rows>
    </View>
  );
}
