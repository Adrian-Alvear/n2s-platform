import * as THREE from "three";

/**
 * Round 9 concept B: the image-warp plane. Plain three.js (no r3f): one
 * full-box quad, one shader that displaces the outgoing screenshot upward
 * and the incoming one in from below, with a slight RGB split at the
 * middle. Renders only while a transition runs (or on resize). The program
 * is compiled with compileAsync before the first visible frame (the shader
 * warm-up rule), and each texture is uploaded with initTexture in its own
 * idle slot rather than on the first draw.
 */
const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const fragmentShader = /* glsl */ `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uP;
uniform vec2 uRA;
uniform vec2 uRB;
varying vec2 vUv;
vec2 cover(vec2 uv, vec2 r) { return vec2((uv.x - 0.5) * r.x + 0.5, 1.0 - (1.0 - uv.y) * r.y); }
vec4 tex(sampler2D t, vec2 uv) { return texture2D(t, clamp(uv, 0.0, 1.0)); }
void main() {
  float s = sin(3.14159 * uP);
  float wave = 0.6 + 0.4 * sin(vUv.x * 6.2832 + uP * 5.0);
  vec2 da = vec2(0.0, uP * 0.45 * wave);
  vec2 db = vec2(0.0, -(1.0 - uP) * 0.45 * wave);
  vec2 split = vec2(s * 0.012, 0.0);
  vec2 a = cover(vUv, uRA) + da;
  vec2 b = cover(vUv, uRB) + db;
  vec4 ca = vec4(tex(uA, a + split).r, tex(uA, a).g, tex(uA, a - split).b, 1.0);
  vec4 cb = vec4(tex(uB, b + split).r, tex(uB, b).g, tex(uB, b - split).b, 1.0);
  float m = smoothstep(0.0, 1.0, (uP * 1.4) - (1.0 - vUv.y) * 0.4);
  gl_FragColor = mix(ca, cb, m);
  #include <colorspace_fragment>
}
`;

export type Warp = {
  /** Show project i; warp from the current one when animate is true. */
  show(i: number, animate: boolean): Promise<void>;
  dispose(): void;
};

const idle = () =>
  new Promise<void>((r) =>
    "requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 50),
  );

export async function createWarp(canvas: HTMLCanvasElement, srcs: (string | null)[]): Promise<Warp> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blank.needsUpdate = true;
  const u = {
    uA: { value: blank as THREE.Texture },
    uB: { value: blank as THREE.Texture },
    uP: { value: 0 },
    uRA: { value: new THREE.Vector2(1, 1) },
    uRB: { value: new THREE.Vector2(1, 1) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader });
  const geo = new THREE.PlaneGeometry(2, 2);
  scene.add(new THREE.Mesh(geo, mat));

  const size = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    return w / Math.max(1, h);
  };
  let plane = size();
  await renderer.compileAsync(scene, camera);

  // Textures load lazily, each uploaded in an idle slot.
  const loader = new THREE.TextureLoader();
  const cache = new Map<number, Promise<THREE.Texture | null>>();
  const load = (i: number) => {
    const src = srcs[i];
    if (!src) return Promise.resolve(null);
    let p = cache.get(i);
    if (!p) {
      p = loader.loadAsync(src).then(async (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        await idle();
        renderer.initTexture(t);
        return t;
      });
      cache.set(i, p);
    }
    return p;
  };
  const ratio = (t: THREE.Texture, out: THREE.Vector2) => {
    const img = t.image as { width: number; height: number };
    const ia = img.width / img.height;
    if (ia > plane) out.set(plane / ia, 1);
    else out.set(1, ia / plane);
  };
  const draw = () => renderer.render(scene, camera);

  let raf = 0;
  const ro = new ResizeObserver(() => {
    plane = size();
    ratio(u.uA.value, u.uRA.value);
    ratio(u.uB.value, u.uRB.value);
    if (!raf) draw();
  });
  ro.observe(canvas);

  // Warm the neighbours after the first one.
  const warm = async () => {
    for (let i = 0; i < srcs.length; i++) await load(i);
  };

  let token = 0;
  return {
    async show(i, animate) {
      const mine = ++token;
      const t = await load(i);
      if (!t || mine !== token) return;
      cancelAnimationFrame(raf);
      raf = 0;
      if (!animate || u.uA.value === blank) {
        u.uA.value = t;
        ratio(t, u.uRA.value);
        u.uP.value = 0;
        draw();
        void warm();
        return;
      }
      u.uB.value = t;
      ratio(t, u.uRB.value);
      const t0 = performance.now();
      const dur = 1100;
      await new Promise<void>((done) => {
        const f = (now: number) => {
          const k = Math.min(1, (now - t0) / dur);
          u.uP.value = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
          draw();
          if (k < 1 && mine === token) raf = requestAnimationFrame(f);
          else {
            raf = 0;
            done();
          }
        };
        raf = requestAnimationFrame(f);
      });
      if (mine !== token) return;
      u.uA.value = t;
      u.uRA.value.copy(u.uRB.value);
      u.uP.value = 0;
      draw();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      geo.dispose();
      mat.dispose();
      blank.dispose();
      cache.forEach((p) => p.then((t) => t?.dispose()));
      renderer.dispose();
    },
  };
}
