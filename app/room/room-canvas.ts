import * as THREE from "three";

/**
 * The few surfaces in the room that carry words: drawn once into a canvas
 * and used as a texture (no DOM in the scene, so they cost nothing per
 * frame and sit in the room's light).
 *
 *  - The whiteboard: the studio line and the focus list, written with
 *    hand-drawn marks (wobbly underline, boxes, ticks, an arrow) in the
 *    site's own typeface: a whiteboard, not a handwriting font.
 *  - The phone (Morning Brief): the bot's notification, copied from the
 *    project's own screenshot (public/work/morning-brief/telegram.webp).
 *  - The tablet (Feed): a sketch of its tabs and source rows, with words
 *    from lib/work-data.ts only and grey bars where real content would go.
 */
export type Board = { line: string; title: string; items: string[] };

const INK = "#24221f";
const ACCENT = "#a8752f";

/** The page's typeface, as the canvas must name it. */
function fontFamily() {
  const el = document.querySelector(".room-page") ?? document.body;
  return getComputedStyle(el).fontFamily || "ui-sans-serif, system-ui, sans-serif";
}

/** A small seeded random, so the hand-drawn marks are the same each time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A marker stroke through points, each nudged a little. */
function stroke(g: CanvasRenderingContext2D, pts: [number, number][], r: () => number, wob: number, width: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.globalAlpha = 0.92;
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const jx = x + (r() - 0.5) * wob;
    const jy = y + (r() - 0.5) * wob;
    if (i === 0) g.moveTo(jx, jy);
    else {
      const [px, py] = pts[i - 1]!;
      g.quadraticCurveTo((px + jx) / 2 + (r() - 0.5) * wob, (py + jy) / 2 + (r() - 0.5) * wob, jx, jy);
    }
  });
  g.stroke();
  g.restore();
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The whiteboard's writing, on a transparent canvas of the board's aspect. */
export function drawBoard(board: Board, scale = 1) {
  const c = document.createElement("canvas");
  c.width = Math.round(1248 * scale);
  c.height = Math.round(800 * scale);
  paintBoard(c, board);
  return texture(c);
}

/** (Re)paint the board's writing into its canvas: clears any drawing. */
export function paintBoard(c: HTMLCanvasElement, board: Board) {
  const scale = c.width / 1248;
  const g = c.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.scale(scale, scale);
  const r = rng(7);
  const fam = fontFamily();

  // The studio line: large, a hair off level, with a wobbly underline.
  g.save();
  g.translate(70, 92);
  g.rotate(-0.012);
  g.fillStyle = INK;
  g.font = `600 64px ${fam}`;
  g.textBaseline = "alphabetic";
  const lines = wrap(g, board.line, 820);
  lines.forEach((l, i) => g.fillText(l, 0, 66 + i * 76));
  const lastW = g.measureText(lines[lines.length - 1] ?? "").width;
  const uy = 66 + (lines.length - 1) * 76 + 22;
  stroke(g, [[0, uy], [lastW * 0.35, uy + 4], [lastW * 0.7, uy - 2], [lastW + 10, uy + 3]], r, 6, 7, ACCENT);
  g.restore();

  // The focus list, on the right of a divider: boxes, ticks.
  const top = 92 + 66 + lines.length * 76 + 60;
  g.save();
  g.translate(78, top);
  g.rotate(0.008);
  g.fillStyle = INK;
  g.font = `600 30px ${fam}`;
  g.fillText(board.title.toUpperCase(), 0, 0);
  stroke(g, [[0, 14], [g.measureText(board.title.toUpperCase()).width + 8, 16]], r, 3, 4, INK);
  g.font = `500 38px ${fam}`;
  const colW = 520;
  board.items.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = col * colW;
    const y = 70 + row * 66;
    stroke(g, [[x, y - 26], [x + 30, y - 27], [x + 31, y + 3], [x + 1, y + 2], [x, y - 26]], r, 3.5, 4, INK);
    stroke(g, [[x + 6, y - 12], [x + 14, y - 2], [x + 38, y - 36]], r, 3, 5, ACCENT);
    g.fillText(item, x + 52, y);
  });
  g.restore();

  // A small arrow from the list toward the monitor below the board.
  stroke(g, [[1110, 560], [1130, 640], [1100, 720]], r, 4, 5, INK);
  stroke(g, [[1084, 700], [1100, 722], [1124, 706]], r, 3, 5, INK);
  g.setTransform(1, 0, 0, 1, 0, 0);

}

/** The phone's lock screen with the brief's notification. `on` 0..1. */
export function drawPhone(scale = 1) {
  const W = Math.round(300 * scale);
  const H = Math.round(640 * scale);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.scale(scale, scale);
  const fam = fontFamily();
  const bg = g.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, "#1c1d22");
  bg.addColorStop(1, "#0c0d10");
  g.fillStyle = bg;
  g.fillRect(0, 0, 300, 640);
  g.fillStyle = "#e9e6df";
  g.textAlign = "center";
  g.font = `300 78px ${fam}`;
  g.fillText("7:00", 150, 150);
  g.font = `500 17px ${fam}`;
  g.fillStyle = "#a39e93";
  g.fillText("Mon Dec 7", 150, 182);
  // The notification card.
  g.textAlign = "left";
  g.fillStyle = "rgba(236,232,223,0.13)";
  g.beginPath();
  g.roundRect(16, 228, 268, 150, 22);
  g.fill();
  g.fillStyle = "#c9a46e";
  g.beginPath();
  g.roundRect(32, 246, 30, 30, 8);
  g.fill();
  g.fillStyle = "#e9e6df";
  g.font = `600 17px ${fam}`;
  g.fillText("Morning Brief bot", 74, 267);
  g.fillStyle = "#a39e93";
  g.font = `500 14px ${fam}`;
  g.fillText("7:00 AM", 216, 267);
  g.fillStyle = "#e9e6df";
  g.font = `500 18px ${fam}`;
  wrap(g, "Good morning, Adrian · Mon Dec 7 · ☁️ 2°C, snow later", 236).forEach((l, i) => g.fillText(l, 32, 310 + i * 25));
  return texture(c);
}

/** The Feed tablet: tabs and source rows (a labelled sketch). */
export function drawTablet(scale = 1) {
  const W = Math.round(720 * scale);
  const H = Math.round(488 * scale);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.scale(scale, scale);
  const fam = fontFamily();
  g.fillStyle = "#121316";
  g.fillRect(0, 0, 720, 488);
  g.font = `600 30px ${fam}`;
  let x = 36;
  ["Feed", "Stories", "Trending"].forEach((t, i) => {
    g.fillStyle = i === 0 ? "#e9e6df" : "#77726a";
    g.fillText(t, x, 58);
    if (i === 0) {
      g.fillStyle = "#c9a46e";
      g.fillRect(x, 70, g.measureText(t).width, 4);
    }
    x += g.measureText(t).width + 34;
  });
  g.fillStyle = "#2a2b2f";
  g.fillRect(36, 88, 648, 2);
  ["RSS", "YouTube channels", "GitHub users", "Blogs with no RSS"].forEach((s, i) => {
    const y = 128 + i * 90;
    g.fillStyle = "#77726a";
    g.font = `500 20px ${fam}`;
    g.fillText(s, 36, y);
    g.fillStyle = "#3a3b40";
    g.fillRect(36, y + 16, 560 - ((i * 83) % 170), 18);
    g.fillStyle = "#26272b";
    g.fillRect(36, y + 44, 380 - ((i * 47) % 120), 12);
    g.fillStyle = "#26272b";
    g.fillRect(620, y - 14, 64, 64);
  });
  return texture(c);
}

/** A marker stroke drawn on the board, from a to b (canvas fractions, y
 *  down). The visitor's drawing: it lives only until the page reloads. */
export function boardStroke(c: HTMLCanvasElement, a: [number, number], b: [number, number]) {
  const g = c.getContext("2d")!;
  g.save();
  g.strokeStyle = INK;
  g.globalAlpha = 0.9;
  g.lineWidth = Math.max(2, c.width * 0.0055);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(a[0] * c.width, a[1] * c.height);
  g.lineTo(b[0] * c.width, b[1] * c.height);
  g.stroke();
  g.restore();
}
