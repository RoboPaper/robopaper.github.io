export const NAVIGATION_MIN = 190;
export const NAVIGATION_MAX = 360;
export const NAVIGATION_DEFAULT = 248;
export const NAVIGATION_RAIL = 56;
export function navigationWidth(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.max(NAVIGATION_MIN, Math.min(NAVIGATION_MAX, value)))
    : NAVIGATION_DEFAULT;
}
