import Svg, { Path } from "react-native-svg";
import { SIZES } from "@/constants/tokens";
import { OS_LOGO_PATHS } from "./os-logo-paths";

/** The logo of an OS, by the id `osLogoId` gives. Nothing for unknown ids. */
export function OsLogo({
  id,
  color,
  label,
  size = SIZES.icon,
}: {
  id: string;
  color: string;
  label?: string;
  size?: number;
}) {
  const path = OS_LOGO_PATHS[id];
  if (!path) return null;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityLabel={label}
    >
      <Path d={path} fill={color} />
    </Svg>
  );
}
