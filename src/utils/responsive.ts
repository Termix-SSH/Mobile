export function getMaxKeyboardHeight(
  screenHeight: number,
  isLandscape: boolean,
  isIPad: boolean = false,
): number {
  if (!isLandscape) return screenHeight;
  const cap = isIPad ? 0.6 : 0.4;
  return screenHeight * cap;
}
