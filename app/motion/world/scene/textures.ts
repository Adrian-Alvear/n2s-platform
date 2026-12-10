import * as THREE from "three";

/** Canvas-drawn textures: signs, tablets, the blob shadow, dust. */

const SANS = "ui-sans-serif, system-ui, -apple-system, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Wrap text to lines no wider than `max`. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > max && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** A sign: optional small number, then a name. */
export function signTexture(label: string, n?: string, w = 512, h = 192) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#0c0e14";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(244,246,250,0.22)";
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 12);
    if (n) {
      g.fillStyle = "rgba(240,217,168,0.9)";
      g.font = `500 ${Math.round(h * 0.17)}px ${MONO}`;
      g.fillText(n, 30, h * 0.33);
    }
    g.fillStyle = "#f4f6fa";
    let size = Math.round(h * 0.38);
    do {
      g.font = `600 ${size}px ${SANS}`;
      size -= 3;
    } while (g.measureText(label).width > w - 60 && size > 16);
    g.fillText(label, 30, n ? h * 0.78 : h * 0.62);
  }
  return tex(c);
}

/** A tablet: a title set large and a line under it, wrapped. */
export function tabletTexture(title: string, line: string, w = 1024, h = 640) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#0b0d13";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f4f6fa";
    g.font = `600 74px ${SANS}`;
    const tl = wrap(g, title, w - 120);
    tl.forEach((l, i) => g.fillText(l, 60, 130 + i * 86));
    g.fillStyle = "#9aa1af";
    g.font = `400 36px ${SANS}`;
    const ll = wrap(g, line, w - 120);
    const y0 = 130 + tl.length * 86 + 40;
    ll.forEach((l, i) => g.fillText(l, 60, y0 + i * 48));
  }
  return tex(c);
}

/** A soft round blob: contact shadows and dust. */
export function blobTexture(inner = "rgba(0,0,0,0.7)", outer = "rgba(0,0,0,0)") {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, inner);
    r.addColorStop(1, outer);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

/** A screenshot, longest side ≤ 1024, as a texture. Cached by src. */
const images = new Map<string, Promise<THREE.Texture>>();
export function imageTexture(src: string) {
  let p = images.get(src);
  if (!p) {
    p = new Promise<THREE.Texture>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const s = Math.min(1, 1024 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        const t = tex(c);
        t.generateMipmaps = true;
        resolve(t);
      };
      img.onerror = reject;
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}
