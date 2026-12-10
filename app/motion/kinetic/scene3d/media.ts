import * as THREE from "three";
import type { Project } from "../../projects";

/**
 * What a 3D screen shows (round 14): an image or a video, with known pixel
 * size so the scene can be built before anything loads. Video follows the
 * research notes (docs/research/2026-12-motion-intros.md): one persistent
 * <video>, the poster as an image texture until canplay, sRGB, no mipmaps,
 * the map swapped on the same material without remounting.
 */
export type Media = { type: "image" | "video"; src: string; poster?: string; width: number; height: number };

const MAX = 1024;

/** A project's media for now: its screenshot, or its name and stack set as
 *  type. (Clips arrive in a later round from app/motion/clips.ts.) */
const made = new Map<string, Media>();
export function mediaFor(p: Project): Media {
  let m = made.get(p.slug);
  if (!m) {
    if (p.shot) m = { type: "image", src: p.shot.src, width: p.shot.width, height: p.shot.height };
    else {
      const c = textCanvas(p);
      m = { type: "image", src: c.toDataURL("image/png"), width: c.width, height: c.height };
    }
    made.set(p.slug, m);
  }
  return m;
}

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

const images = new Map<string, Promise<THREE.Texture>>();
/** An image as a texture, longest side ≤ 1024 px. Cached by src. */
export function imageTexture(src: string): Promise<THREE.Texture> {
  let t = images.get(src);
  if (!t) {
    t = (async () => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      await img.decode();
      const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    })();
    images.set(src, t);
  }
  return t;
}

/** The still to show first: the image itself, or a video's poster. */
export function stillTexture(m: Media): Promise<THREE.Texture | null> {
  const src = m.type === "image" ? m.src : m.poster;
  return src ? imageTexture(src) : Promise.resolve(null);
}

let shared: HTMLVideoElement | null = null;
/** The one <video> every 3D screen uses; never removed from memory. */
function sharedVideo() {
  if (!shared) {
    shared = document.createElement("video");
    shared.muted = true;
    shared.loop = true;
    shared.playsInline = true;
    shared.preload = "auto";
    shared.crossOrigin = "anonymous";
  }
  return shared;
}

/**
 * Plays a video media on the shared element and hands back its texture once
 * it can play. Calls `frame` for each new video frame (so a demand-driven
 * canvas renders only when the picture changes). Returns a stop function.
 * Reduced motion, Save-Data or a refused play() keep the poster.
 */
export function playVideo(m: Media, onTexture: (t: THREE.Texture) => void, frame: () => void): () => void {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || nav.connection?.saveData) return () => {};
  const v = sharedVideo();
  let tex: THREE.VideoTexture | null = null;
  let handle = 0;
  let dead = false;
  const loop = () => {
    frame();
    if (!dead) handle = v.requestVideoFrameCallback(loop);
  };
  const onCan = () => {
    if (dead || tex) return;
    void v
      .play()
      .then(() => {
        if (dead) return;
        tex = new THREE.VideoTexture(v);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        onTexture(tex);
        handle = v.requestVideoFrameCallback(loop);
      })
      .catch(() => {});
  };
  const onVis = () => {
    if (document.hidden) v.pause();
    else if (tex) void v.play().catch(() => {});
  };
  v.addEventListener("canplay", onCan);
  document.addEventListener("visibilitychange", onVis);
  if (v.getAttribute("src") !== m.src) {
    v.src = m.src;
    v.load();
  } else onCan();
  return () => {
    dead = true;
    v.cancelVideoFrameCallback(handle);
    v.removeEventListener("canplay", onCan);
    document.removeEventListener("visibilitychange", onVis);
    v.pause();
    tex?.dispose();
  };
}
