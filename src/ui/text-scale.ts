import { FONT_SIZES, LINE_HEIGHT } from "@/constants/tokens";

const token = (size: number): [number, number] => [
  size,
  Math.round(size * LINE_HEIGHT),
];

// Font sizes and line heights of the text classes the app uses (see tailwind.config.js).
const SIZES: Record<string, [number, number]> = {
  "text-small": token(FONT_SIZES.small),
  "text-normal": token(FONT_SIZES.normal),
  "text-medium": token(FONT_SIZES.medium),
  "text-large": token(FONT_SIZES.large),
  "text-title": token(FONT_SIZES.title),
};

/**
 * Size of the last size class in a className, or null when it has none.
 * NativeWind owns the class styles, so scaling has to come from an explicit style.
 */
export function classSize(className?: string): [number, number] | null {
  if (!className) return null;
  let found: [number, number] | null = null;
  for (const token of className.split(/\s+/)) found = SIZES[token] ?? found;
  return found;
}

export function scaledTextStyle(
  className: string | undefined,
  scale: number,
): { fontSize: number; lineHeight: number } | null {
  if (scale === 1) return null;
  const size = classSize(className);
  if (!size) return null;
  return {
    fontSize: Math.round(size[0] * scale * 10) / 10,
    lineHeight: Math.round(size[1] * scale * 10) / 10,
  };
}

const NOT_A_COLOR = /^text-(left|right|center|justify|auto)$/;

/**
 * Whether a className sets the text color. Two color classes on one text are
 * settled by the alphabet, so a default color may only go in when there is none.
 */
export function hasTextColor(className?: string): boolean {
  return (className ?? "")
    .split(/\s+/)
    .some((c) => c.startsWith("text-") && !SIZES[c] && !NOT_A_COLOR.test(c));
}
