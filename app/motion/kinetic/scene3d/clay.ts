import * as THREE from "three";

/**
 * Round 14: matte clay materials for K12 and K14, by part role, so a Blender
 * GLB can later map onto the same names. Standard, roughness ~0.8, lit by a
 * small local Lightformer environment (no network HDR).
 */
const clay = (color: string, roughness = 0.82, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export const CLAY = {
  // Laptop (K14).
  shell: clay("#8b857d"),
  shellDark: clay("#45423e", 0.7),
  well: clay("#1a1918", 0.9),
  key: clay("#2a2927", 0.75),
  pad: clay("#7b756e", 0.55),
  bezel: clay("#0b0b0b", 0.45),
  // Truck (K12).
  paint: clay("#c66a43", 0.62),
  paintDark: clay("#8f4a2f", 0.7),
  chassis: clay("#2b2927", 0.8),
  bed: clay("#6f6963", 0.85),
  glass: clay("#18232b", 0.22, 0.1),
  tyre: clay("#141312", 0.95),
  rim: clay("#c9c2b8", 0.4, 0.35),
  lamp: new THREE.MeshBasicMaterial({ color: "#fff2d6", toneMapped: false }),
  tail: new THREE.MeshBasicMaterial({ color: "#ff5a3c", toneMapped: false }),
};

/** A flat rounded rectangle (bezels, wells): faces +z. */
export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ShapeGeometry(s, 6);
}

/** A soft radial blob (shadows, dust) as a small canvas texture. */
let blob: THREE.CanvasTexture | null = null;
export function blobTexture() {
  if (!blob) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.45, "rgba(255,255,255,0.55)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    blob = new THREE.CanvasTexture(c);
  }
  return blob;
}

/** A white-on-black radial fade, for alphaMaps (which read the green channel). */
let fade: THREE.CanvasTexture | null = null;
export function fadeTexture() {
  if (!fade) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 256);
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "#fff");
    r.addColorStop(0.3, "#ccc");
    r.addColorStop(0.7, "#333");
    r.addColorStop(1, "#000");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    fade = new THREE.CanvasTexture(c);
  }
  return fade;
}

/** The display area every device is built around (16:10); the media sits
 *  inside it at its own aspect, letter- or pillar-boxed on black. */
export const DISPLAY = { w: 1.6, h: 1.0 };
export function fitInDisplay(aspect: number) {
  return aspect > DISPLAY.w / DISPLAY.h
    ? { w: DISPLAY.w, h: DISPLAY.w / aspect }
    : { w: DISPLAY.h * aspect, h: DISPLAY.h };
}
