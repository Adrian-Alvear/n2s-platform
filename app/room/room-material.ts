import * as THREE from "three";

export { phaseName } from "./day-phase";

/**
 * The room's materials. One ShaderMaterial draws every baked surface: it
 * mixes the per-vertex light channels (room-geometry.ts) with a handful of
 * uniforms, so switching the lamp, changing the hour or hovering an object
 * is a uniform write and a single redraw — no lights, no shadows, no
 * recompiles. Two tiny additive materials fake the lamp's glow (a halo and
 * a light cone); no post-processing.
 */

export type Palette = {
  sky: THREE.Color;
  ground: THREE.Color;
  win: THREE.Color;
  pane: THREE.Color;
  clear: THREE.Color;
};

const pal = (
  sky: [string, number],
  ground: [string, number],
  win: [string, number],
  pane: string,
  clear: string,
): Palette => ({
  sky: new THREE.Color(sky[0]).multiplyScalar(sky[1]),
  ground: new THREE.Color(ground[0]).multiplyScalar(ground[1]),
  win: new THREE.Color(win[0]).multiplyScalar(win[1]),
  pane: new THREE.Color(pane),
  clear: new THREE.Color(clear),
});

export const PALETTES = {
  night: pal(["#9aa6c4", 0.5], ["#c9a46e", 0.12], ["#7f8fbf", 0.32], "#1a2235", "#0b0c10"),
  dawn: pal(["#f2cdb0", 0.4], ["#c9a46e", 0.08], ["#ffb889", 0.9], "#eaa77f", "#141110"),
  day: pal(["#ece8df", 0.68], ["#c9a46e", 0.1], ["#fff3df", 1.3], "#d6e3ea", "#16140f"),
  dusk: pal(["#d9a184", 0.42], ["#c9a46e", 0.07], ["#ff9d62", 0.85], "#b8684f", "#120f0d"),
  /** Day/night off: the v1 evening, a still window. */
  fixed: pal(["#ece8df", 0.42], ["#c9a46e", 0.08], ["#7f8fbf", 0.08], "#1a2235", "#0e0e0c"),
} as const;

/** Local hour → palette, blended between named keyframes. */
const KEYS: [number, keyof typeof PALETTES][] = [
  [0, "night"],
  [5, "night"],
  [6.5, "dawn"],
  [8.5, "day"],
  [16.5, "day"],
  [18.5, "dusk"],
  [20, "night"],
  [24, "night"],
];

export function paletteAt(hour: number, out: Palette = clonePalette(PALETTES.night)): Palette {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]![0] <= h) i++;
  const [h0, a] = KEYS[i]!;
  const [h1, b] = KEYS[i + 1]!;
  const t = THREE.MathUtils.smoothstep(h, h0, h1);
  for (const k of ["sky", "ground", "win", "pane", "clear"] as const) {
    out[k].copy(PALETTES[a][k]).lerp(PALETTES[b][k], t);
  }
  return out;
}

export const clonePalette = (p: Palette): Palette => ({
  sky: p.sky.clone(),
  ground: p.ground.clone(),
  win: p.win.clone(),
  pane: p.pane.clone(),
  clear: p.clear.clone(),
});

/** The lamp's light: the usual warm white, and the easter egg's ember. */
export const LAMP_COLORS = { warm: new THREE.Color("#f2cf96"), ember: new THREE.Color("#f4a165") } as const;
export const HALO_COLORS = { warm: new THREE.Color("#ffd9a0"), ember: new THREE.Color("#ffb07a") } as const;

/** How much of the night is in the window: 1 at night, 0 by day. */
export function nightAt(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 8.5 && h <= 16.5) return 0;
  if (h < 5 || h >= 20) return 1;
  if (h < 8.5) return 1 - THREE.MathUtils.smoothstep(h, 5, 7.5);
  return THREE.MathUtils.smoothstep(h, 17.5, 20);
}

export type LightOpts = { lampOn: boolean; mood: boolean; ember?: boolean; night?: number; city?: boolean };

/** Write palette + switches into the room material's uniforms. */
export function applyLighting(m: THREE.ShaderMaterial, p: Palette, opts: LightOpts) {
  const u = m.uniforms;
  const lift = opts.mood ? 1.4 : 1;
  (u.uSky!.value as THREE.Color).copy(p.sky).multiplyScalar(lift);
  (u.uGround!.value as THREE.Color).copy(p.ground).multiplyScalar(lift);
  (u.uWin!.value as THREE.Color).copy(p.win);
  (u.uPane!.value as THREE.Color).copy(p.pane);
  (u.uLamp!.value as THREE.Color).copy(opts.ember ? LAMP_COLORS.ember : LAMP_COLORS.warm).multiplyScalar(opts.mood ? 3.6 : 2.4);
  u.uLampOn!.value = opts.lampOn ? 1 : 0;
  u.uCity!.value = opts.city ? (opts.night ?? 0) : 0;
}

/** The light the shader would give a surface with these channels, without
 *  its albedo: for the few things drawn with their own material (the
 *  whiteboard's writing), so they sit in the same light. */
export function lightOf(
  m: THREE.ShaderMaterial,
  c: { sky: number; ao: number; lamp: number; win: number; glow: number },
  out: THREE.Color,
) {
  const u = m.uniforms;
  const fade = u.uFade!.value as number;
  out.copy(u.uGround!.value as THREE.Color).lerp(u.uSky!.value as THREE.Color, c.sky);
  out.add(tmpC.copy(u.uWin!.value as THREE.Color).multiplyScalar(c.win));
  out.add(tmpC.copy(u.uGlow!.value as THREE.Color).multiplyScalar(c.glow));
  out.multiplyScalar(fade);
  const lamp = (u.uLampOn!.value as number) * (u.uLampK!.value as number) * c.lamp;
  out.add(tmpC.copy(u.uLamp!.value as THREE.Color).multiplyScalar(lamp));
  return out.multiplyScalar(c.ao);
}
const tmpC = new THREE.Color();

/** A texture used only for surface detail; a flat grey until it loads. */
function detailTexture() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** Load a detail map into a placeholder (no recompile: same sampler) and
 *  measure its mean, so the detail darkens and lightens around 1. */
export function loadDetail(m: THREE.ShaderMaterial, key: "uWood" | "uPlaster", url: string) {
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 16;
      const g = c.getContext("2d")!;
      g.drawImage(img, 0, 0, 16, 16);
      const d = g.getImageData(0, 0, 16, 16).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i]!;
      const t = new THREE.Texture(img);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
      const old = m.uniforms[key]!.value as THREE.Texture;
      m.uniforms[key]!.value = t;
      m.uniforms[`${key}Mean`]!.value = Math.max(0.05, sum / (d.length / 4) / 255);
      old.dispose();
      resolve();
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

/** v5: the practical lights' colours, all near 2700 K. */
export const PRACTICAL = {
  pendant: new THREE.Color("#ff9a45").multiplyScalar(0.9),
  floor: new THREE.Color("#ff9e45").multiplyScalar(2.0),
  track: new THREE.Color("#ffc58a").multiplyScalar(2.4),
} as const;

/** Where the practical lights are, for the shader (positions from
 *  room-geometry, passed in so this module stays free of it). */
export type PracticalRig = {
  pendants: readonly THREE.Vector3[];
  floor: THREE.Vector3;
  track: readonly { at: THREE.Vector3; aim: THREE.Vector3 }[];
  /** v8: the standing lamp's light: 1 mostly down (a shade), 0 all round. */
  floorDown?: number;
  floorColor?: THREE.Color;
};
export function setPracticalRig(m: THREE.ShaderMaterial, rig: PracticalRig) {
  const u = m.uniforms;
  rig.pendants.forEach((p, i) => (u.uPend!.value as THREE.Vector3[])[i]!.copy(p));
  (u.uFloorP!.value as THREE.Vector3).copy(rig.floor);
  if (rig.floorDown !== undefined) u.uFloorDown!.value = rig.floorDown;
  if (rig.floorColor) (u.uFloorC!.value as THREE.Color).copy(rig.floorColor);
  rig.track.forEach((t, i) => {
    (u.uTrackP!.value as THREE.Vector3[])[i]!.copy(t.at);
    (u.uTrackD!.value as THREE.Vector3[])[i]!.copy(t.aim).sub(t.at).normalize();
  });
}

export function roomMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSky: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uWin: { value: new THREE.Color() },
      uLamp: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color("#dcdfe0").multiplyScalar(0.25) },
      uPane: { value: new THREE.Color() },
      uLampOn: { value: 1 },
      uHover: { value: -1 },
      /** The entrance: ambient light (0 dark → 1) and the lamp (0 → 1). */
      uFade: { value: 1 },
      uLampK: { value: 1 },
      /** City lights in the window, by night (0 off). */
      uCity: { value: 0 },
      /** Surface detail strength (0 off). */
      uDetail: { value: 0 },
      uWood: { value: detailTexture() },
      uPlaster: { value: detailTexture() },
      uWoodMean: { value: 0.5 },
      uPlasterMean: { value: 0.5 },
      /** v4: the night table's picture light, the room light (the switch)
       *  and the blind (0 up, 1 down: it shades the window light). */
      uSide: { value: new THREE.Color("#ffc98a").multiplyScalar(2.6) },
      uSideOn: { value: 1 },
      uRoomL: { value: 0 },
      uBlind: { value: 0 },
      /** v5: the practical lights (0 = the v4 room, no per-pixel lights). */
      uWarm: { value: 0 },
      uAmb: { value: 1 },
      uSheen: { value: 1 },
      uPend: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
      uPendC: { value: PRACTICAL.pendant.clone() },
      uPendOn: { value: 1 },
      uFloorP: { value: new THREE.Vector3() },
      uFloorC: { value: PRACTICAL.floor.clone() },
      uFloorOn: { value: 1 },
      uRich: { value: 1 },
      uFloorDown: { value: 1 },
      uHoverK: { value: 0 },
      uTrackP: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
      uTrackD: { value: [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)] },
      uTrackC: { value: PRACTICAL.track.clone() },
      uTrackOn: { value: 1 },
      /** v6: the LED strip behind the monitor (colour drifts from script). */
      uLed: { value: new THREE.Color("#d9a67a") },
      uLedOn: { value: 1 },
      /** v9: the visitor's light tones, as tints on each light's glowing
       *  glass (1 = as designed); the light itself is tinted on the CPU. */
      uTintLamp: { value: new THREE.Color(1, 1, 1) },
      uTintPend: { value: new THREE.Color(1, 1, 1) },
      uTintFloor: { value: new THREE.Color(1, 1, 1) },
      uTintTrack: { value: new THREE.Color(1, 1, 1) },
      uLedTint: { value: new THREE.Color(1, 1, 1) },
      /** v9: the oak slat wall (first slat's z, pitch, slat width / pitch)
       *  and the plank floor's sheen. */
      uSlat: { value: new THREE.Vector3(0, 0.07, 0.6) },
      uGloss: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 albedo;
      attribute vec3 aL1;
      attribute vec3 aL2;
      attribute float aId;
      attribute float aTex;
      attribute float aSide;
      varying float vSide;
      varying vec3 vAlb;
      varying vec3 vL1;
      varying vec3 vL2;
      varying float vId;
      varying float vTex;
      varying vec3 vPos;
      varying vec3 vNor;
      void main() {
        vAlb = albedo; vL1 = aL1; vL2 = aL2; vId = aId; vTex = aTex; vSide = aSide;
        vNor = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSky, uGround, uWin, uLamp, uGlow, uPane, uSide;
      uniform float uLampOn, uHover, uHoverK, uFade, uLampK, uCity, uDetail, uWoodMean, uPlasterMean, uSideOn, uRoomL, uBlind;
      uniform float uWarm, uAmb, uSheen, uPendOn, uFloorOn, uTrackOn, uLedOn, uRich, uFloorDown;
      uniform vec3 uLed, uLedTint, uTintLamp, uTintPend, uTintFloor, uTintTrack, uSlat;
      uniform float uGloss;
      uniform vec3 uPend[3], uTrackP[3], uTrackD[3], uFloorP, uPendC, uFloorC, uTrackC;
      varying vec3 vNor;
      varying float vSide;
      uniform sampler2D uWood, uPlaster;
      varying vec3 vAlb;
      varying vec3 vL1;
      varying vec3 vL2;
      varying float vId;
      varying float vTex;
      varying vec3 vPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // v9: a cheaper hash (no sin), for the per-pixel wood patterns.
      float hash2(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      // A far skyline with a few lit windows, in the pane's (z, y) plane.
      vec3 city(vec2 q) {
        float col = floor(q.x * 14.0);
        float h = 1.02 + hash(vec2(col, 3.0)) * 0.28 + step(0.8, hash(vec2(col, 9.0))) * 0.12;
        if (q.y > h) return vec3(0.0);
        vec2 cell = floor(q * vec2(70.0, 55.0));
        vec2 f = fract(q * vec2(70.0, 55.0));
        float lit = step(0.86, hash(cell)) * step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.7);
        return vec3(0.010, 0.012, 0.018) + vec3(1.0, 0.78, 0.5) * lit * (0.35 + 0.5 * hash(cell + 7.0));
      }
      // A table top between the surface and the light: 0 in its shadow.
      float slab(vec3 p, vec3 L, float y, vec4 r) {
        if (p.y > y - 0.012 || L.y < y) return 1.0;
        float t = (y - p.y) / (L.y - p.y);
        vec2 q = mix(p.xz, L.xz, t);
        vec2 d = min(q - r.xy, r.zw - q);
        return 1.0 - 0.92 * smoothstep(-0.04, 0.04, min(d.x, d.y));
      }
      float shadow(vec3 p, vec3 L) {
        return slab(p, L, 0.75, vec4(-0.85, -2.08, 0.85, -1.36)) * slab(p, L, 0.62, vec4(0.98, -1.86, 1.52, -1.46));
      }
      // One light: its direction l (to the light), the falloff, the facing.
      float reach(vec3 p, vec3 n, vec3 L, float k, out vec3 l) {
        vec3 d = L - p;
        float r2 = dot(d, d);
        l = d * inversesqrt(r2);
        return max(dot(n, l), 0.0) / (1.0 + k * r2);
      }
      // The floor's sheen: a soft, broad reflection of a light in the wood.
      float sheen(vec3 p, vec3 n, vec3 l, vec3 v) {
        return pow(max(dot(reflect(-v, n), l), 0.0), 18.0);
      }
      vec3 practical(vec3 p, vec3 n) {
        vec3 v = normalize(cameraPosition - p);
        // v6 perf: the sheen and the track spots only on the high tier.
        bool rich = uRich > 0.5;
        bool floorish = rich && n.y > 0.9 && p.y < 0.03;
        vec3 sum = vec3(0.0);
        vec3 l;
        // Pendants: bare bulbs, everywhere at once, strongest on the display.
        // (v6 perf: no table shadow; by the window they barely reach under
        // the desk, and it cost two slab tests per pendant per pixel.)
        for (int i = 0; i < 3; i++) {
          float a = reach(p, n, uPend[i], 9.0, l);
          sum += uPendC * a * uPendOn;
          if (floorish) sum += uPendC * uPendOn * sheen(p, n, l, v) * 0.5 * uGloss / (1.0 + 2.0 * dot(uPend[i] - p, uPend[i] - p));
        }
        // The mushroom lamp: a broad pool below the dome's rim (the wall
        // under the shade, the floor), and a softer glow through the glass.
        float f = reach(p, n, uFloorP, 1.6, l) * shadow(p, uFloorP);
        float cones = mix(1.0, smoothstep(0.05, 0.4, l.y) * 1.15 + 0.3, uFloorDown);
        sum += uFloorC * f * cones * uFloorOn;
        if (floorish) sum += uFloorC * uFloorOn * sheen(p, n, l, v) * 0.25 * uGloss / (1.0 + dot(uFloorP - p, uFloorP - p));
        // Track spots: tight cones grazing the back wall (the cone test
        // first; most pixels are outside every cone).
        if (rich && uTrackOn > 0.0) {
          for (int i = 0; i < 3; i++) {
            vec3 dt = uTrackP[i] - p;
            float c = dot(normalize(-dt), uTrackD[i]);
            if (c < 0.9) continue;
            float a = reach(p, n, uTrackP[i], 1.2, l);
            sum += uTrackC * a * smoothstep(0.9, 0.965, c) * uTrackOn;
          }
        }
        // The LED strip: a line light on the desk's back edge; wrapped
        // facing, so it grazes up the wall behind the monitor.
        vec3 q = vec3(clamp(p.x, -0.78, 0.78), 0.757, -2.083);
        vec3 dq = q - p;
        float lf = (0.45 + 0.55 * max(dot(n, normalize(dq + vec3(0.0, 0.0, 0.0001))), 0.0)) / (1.0 + 70.0 * dot(dq, dq));
        sum += uLed * uLedTint * lf * 0.9 * uLedOn;
        return sum * uLampK;
      }
      // v9: oak slats on the window wall: each slat its own shade, a soft
      // rounded front, lit more up high (grazed from above). Returns the
      // grain's texture coordinates in g.
      float slats(float axis, out vec2 g) {
        float s = (vPos.z - uSlat.x) / uSlat.y;
        float id = floor(s);
        float across = clamp(fract(s) / uSlat.z, 0.0, 1.0);
        float h = hash2(vec2(id, 5.0));
        g = vec2(vPos.z * 2.2 + h * 7.0, vPos.y * 0.42);
        float bevel = axis < 0.5 ? 0.8 + 0.8 * across * (1.0 - across) : 0.74;
        float graze = mix(0.74, 1.12, clamp(vPos.y * 0.44, 0.0, 1.0));
        return (0.9 + 0.2 * h) * bevel * graze;
      }
      // v9: oak planks along z, staggered, with dark seams (antialiased).
      float planks(out vec2 g) {
        float w = vPos.x / 0.155;
        float row = floor(w);
        float u = fract(w);
        float zz = (vPos.z + hash2(vec2(row, 2.0)) * 1.9) / 1.3;
        float piece = floor(zz);
        float v = fract(zz);
        vec2 fw = fwidth(vec2(w, zz)) * 1.2;
        float su = smoothstep(0.0, max(fw.x, 0.01), min(u, 1.0 - u));
        float sv = smoothstep(0.0, max(fw.y, 0.003), min(v, 1.0 - v));
        float h = hash2(vec2(row, piece));
        g = vec2(u * 0.3 + h * 3.0, vPos.z * 0.45);
        return (0.86 + 0.24 * h) * mix(0.42, 1.0, su * sv);
      }
      void main() {
        vec3 alb = vAlb;
        if (vTex > 0.5) {
          float mat = floor(vTex / 3.0 + 0.01);
          float axis = vTex - mat * 3.0;
          vec2 g = vec2(0.0);
          if (mat > 4.5) alb *= planks(g);
          else if (mat > 3.5) alb *= slats(axis, g);
          if (uDetail > 0.0) {
            vec2 uv = axis < 0.5 ? vPos.zy : axis < 1.5 ? vPos.xz : vPos.xy;
            float d;
            if (mat > 3.5) d = texture2D(uWood, g).r / uWoodMean;
            else if (mat < 1.5) d = texture2D(uWood, uv * vec2(1.1, 3.2)).r / uWoodMean;
            else if (mat < 2.5) d = texture2D(uPlaster, uv * 0.7).r / uPlasterMean;
            else d = texture2D(uWood, uv.yx * vec2(0.9, 0.35)).r / uWoodMean;
            float k = mat > 3.5 ? 0.5 : mat < 1.5 ? 0.55 : mat < 2.5 ? 0.35 : 0.4;
            alb *= mix(1.0, clamp(d, 0.4, 1.6), k * uDetail);
          }
        }
        vec3 L = (mix(uGround, uSky, vL1.x) * uAmb + uWin * vL2.x * (1.0 - 0.85 * uBlind) + uGlow * vL2.y) * uFade
          + uLamp * (uLampOn * uLampK * vL1.z)
          + uSide * (uSideOn * uLampK * vSide)
          + vec3(1.0, 0.93, 0.84) * (uRoomL * uFade * (0.42 + 0.38 * vL1.x));
        if (uWarm > 0.5) L += practical(vPos, normalize(vNor)) * mix(1.0, vL1.y, 0.5);
        vec3 c = alb * L * vL1.y;
        float e = vL2.z;
        // Emissives follow their own switch: the desk lamp, or (v5) a practical.
        float on = abs(vId - 33.0) < 0.5 ? uPendOn : abs(vId - 34.0) < 0.5 ? uFloorOn : abs(vId - 35.0) < 0.5 ? uTrackOn : uLampOn;
        if (abs(vId - 36.0) < 0.5) c = mix(c, uLed * uLedTint * 1.35 + 0.08, uLedOn * uLampK);
        // v9: each light's glass glows in the visitor's tone (glowing pixels only).
        vec3 tint = vec3(1.0);
        if (e < 0.0) tint = abs(vId - 33.0) < 0.5 ? uTintPend : abs(vId - 34.0) < 0.5 ? uTintFloor : abs(vId - 35.0) < 0.5 ? uTintTrack : abs(vId - 2.0) < 0.5 ? uTintLamp : vec3(1.0);
        if (e > 0.0) c = mix(c, alb, e * mix(0.35, 1.0, uFade));
        else if (e < -2.5) {
          // v8: the globe lamp's opal glass, soft white-warm, fuller at the
          // centre of what you see.
          vec3 vv = normalize(cameraPosition - vPos);
          float face = max(dot(normalize(vNor), vv), 0.0);
          c = mix(c, alb * vec3(1.42, 1.16, 0.86) * (0.62 + 0.45 * face) * tint, on * uLampK);
        } else if (e < -1.5) {
          // v7: the desk lamp's tiered shade, warm white glowing amber from
          // within: brightest where it faces the eye, deeper at the rims.
          vec3 vv = normalize(cameraPosition - vPos);
          float face = max(dot(normalize(vNor), vv), 0.0);
          vec3 glowC = alb * mix(vec3(1.25, 0.42, 0.09), vec3(1.45, 0.84, 0.36), face * face) * (0.5 + 0.45 * face);
          c = mix(c, glowC * tint, on * uLampK);
        } else if (e < 0.0) c = mix(c, alb * 1.6 * tint, -e * on * uLampK);
        if (abs(vId - 9.0) < 0.5) {
          c = uPane * mix(0.25, 1.0, uFade);
          if (uCity > 0.0) c = mix(c, c * 0.55 + city(vec2(vPos.z + 1.5, vPos.y)), uCity);
        }
        if (uHover >= 0.0 && abs(vId - uHover) < 0.5) c = c * (1.0 + 0.32 * uHoverK) + vec3(0.022, 0.018, 0.013) * uHoverK;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** A soft radial disc (the halo around the bulb, the pool on the desk). */
export function haloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: HALO_COLORS.warm.clone() }, uOpacity: { value: 1 } },
    vertexShader: glowVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - r), 2.4) * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

/** The light cone under the shade: brightest at the bulb, fading down. */
export function coneMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color("#ffd9a0") }, uOpacity: { value: 1 } },
    vertexShader: glowVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float a = pow(vUv.y, 1.8) * 0.16 * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}
