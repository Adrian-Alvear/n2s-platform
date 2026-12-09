/**
 * The name of the light at a local hour. Kept free of three.js: the page
 * (room-entry.tsx) shows it in the dev panel before the 3D is loaded.
 */
export type Phase = "night" | "dawn" | "day" | "dusk";

export function phaseName(hour: number): Phase {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5.75 || h >= 19.25) return "night";
  if (h < 7.5) return "dawn";
  if (h < 17.5) return "day";
  return "dusk";
}
