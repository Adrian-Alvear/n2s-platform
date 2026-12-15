/**
 * Choices the page makes before the 3D loads. No three.js here: the page
 * imports this, and three must stay out of its first bundle (it loads only
 * when the visitor enters the room).
 */

/** v8: which standing lamp stands left of the window (Dev panel). */
export type FloorLampKind = "mushroom" | "globe" | "arc";
export const FLOOR_LAMP_KINDS: FloorLampKind[] = ["arc", "globe", "mushroom"];

/** v9: the room's new furnishings, each a Dev-panel switch (warm look only). */
export type Decor = { slats: boolean; plants: boolean; planks: boolean };
export const NO_DECOR: Decor = { slats: false, plants: false, planks: false };
