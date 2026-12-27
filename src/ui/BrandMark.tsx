import Svg, { Path, Rect } from "react-native-svg";
import { BRAND_WHITE } from "@/constants/fixed-colors";
import { SIZES } from "@/constants/tokens";
import { TOKENS_BY_NAME } from "@/constants/theme-tokens";
import { useThemeColor } from "@/contexts/ThemeContext";

/** Dark in every theme, so the white shapes always show. */
const TILE = TOKENS_BY_NAME.get("content")!.dark as string;

/** The Termix mark in the chosen accent. Same shapes as core's brand-mark.ts. */
export function BrandMark({ size = SIZES.control }: { size?: number }) {
  const accent = useThemeColor()("accent");
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Rect width={1024} height={1024} rx={225} fill={TILE} />
      <Rect
        x={227}
        y={244}
        width={570}
        height={92}
        rx={46}
        fill={BRAND_WHITE}
      />
      <Path
        d="M474 336H550V786A38 38 0 0 1 474 786V572.2L542 545V447L474 419.8ZM498 647.5V761.5H550V647.5Z"
        fill={BRAND_WHITE}
        fillRule="evenodd"
      />
      <Path
        d="M306 387.2L510 468.8V523.2L306 604.8V547.5L435.5 496L306 444.5Z"
        fill={accent}
      />
      <Rect x={530.5} y={679.5} width={213} height={50} fill={accent} />
    </Svg>
  );
}
