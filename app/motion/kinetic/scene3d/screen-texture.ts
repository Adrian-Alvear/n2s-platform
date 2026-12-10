import * as THREE from "three";
import type { Project } from "../../projects";

/**
 * The image on each scene's screen: the project's screenshot drawn into a
 * small canvas (longest side ≤ 1024 px), or, with no screenshot, its name
 * and stack line set as type. Cached per project.
 */
const MAX = 1024;
const cache = new Map<string, Promise<THREE.Texture>>();

function textCanvas(p: Project) {
  const c = document.createElement("canvas");
  c.width = MAX;
  c.height = 640;
  const g = c.getContext("2d")!;
  g.fillStyle = "#121212";
  g.fillRect(0, 0, c.width, c.height);
  const fam =
    getComputedStyle(document.querySelector(".mo-bench") ?? document.body).getPropertyValue("--mo-grotesk").trim() ||
    "system-ui";
  g.fillStyle = "#efe9e1";
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 150;
  g.font = `600 ${size}px ${fam}`;
  while (g.measureText(p.title).width > c.width * 0.86 && size > 40) {
    size -= 6;
    g.font = `600 ${size}px ${fam}`;
  }
  g.fillText(p.title, c.width / 2, c.height * 0.4);
  // Stack line, wrapped.
  g.font = `500 30px ui-monospace, monospace`;
  g.fillStyle = "#a49d94";
  const words = p.stack.join(" · ").toUpperCase().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > c.width * 0.84 && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height * 0.64 + i * 44));
  return c;
}

async function shotCanvas(src: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function screenTexture(p: Project): Promise<THREE.Texture> {
  let t = cache.get(p.slug);
  if (!t) {
    t = (p.shot ? shotCanvas(p.shot.src) : Promise.resolve(textCanvas(p))).then((c) => {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    });
    cache.set(p.slug, t);
  }
  return t;
}
