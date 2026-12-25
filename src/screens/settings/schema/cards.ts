import { t } from "@/i18n";
import type { SettingsCardId, SettingsGroup, SettingsItemDef } from "./types";

const TITLES: Record<SettingsCardId, string> = {
  server: t("settings.schema.cards.server"),
  theme: t("settings.schema.cards.theme"),
  text: t("settings.schema.cards.textAndLayout"),
  widgets: t("settings.schema.items.homeScreenWidgets"),
  system: t("settings.schema.items.outsideTheApp"),
  usage: t("settings.schema.cards.usage"),
};

export interface SettingsCard {
  key: string;
  /** Left out for items with no card name, and controls with their own. */
  title?: string;
  items: SettingsItemDef[];
}

/** A page's items as cards, in the order their first item comes. */
export function sectionCards(group: SettingsGroup): SettingsCard[] {
  const cards: SettingsCard[] = [];
  for (const item of group.items) {
    if (item.ownCard) {
      cards.push({ key: `own-${item.id}`, items: [item] });
      continue;
    }
    const key = item.card ?? group.section.id;
    const found = cards.find((c) => c.key === key);
    if (found) found.items.push(item);
    else
      cards.push({
        key,
        title: item.card ? TITLES[item.card] : undefined,
        items: [item],
      });
  }
  return cards;
}

/** A page that is only one link opens what it links to. */
export function directHref(group: SettingsGroup): string | null {
  const [only, more] = group.items;
  return more ? null : (only?.href ?? null);
}
