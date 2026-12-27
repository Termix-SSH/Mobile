import { Linking } from "react-native";
import { QuestionIcon } from "@/ui/icons";
import { t } from "@/i18n";
import { IconButton } from "./Button";
import { Text } from "./Text";

const DOCS = "https://docs.termix.site/";

/** A docs page like "features/terminal", or a full https address. */
export function docsUrl(page: string): string {
  return page.startsWith("https://") ? page : DOCS + page.replace(/^\//, "");
}

/** The one way the app links to docs: a help button, or a link with children. */
export function DocsLink({
  page,
  label,
  children,
}: {
  page: string;
  /** What a screen reader hears. Defaults to "Docs". */
  label?: string;
  children?: string;
}) {
  const open = () => void Linking.openURL(docsUrl(page)).catch(() => {});
  if (children)
    return (
      <Text
        accessibilityRole="link"
        onPress={open}
        className="text-small text-link"
      >
        {children}
      </Text>
    );
  return (
    <IconButton
      icon={QuestionIcon}
      label={label ?? t("ui.docsLink.docs")}
      onPress={open}
    />
  );
}
