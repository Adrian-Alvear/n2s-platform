import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { whenScrollIdle } from "../../motion/scroll-idle";
import { rng } from "./form";

/*
 * three.js helpers for the /ideas canvases. Imported only from the lazy
 * canvas modules, so none of this is in a page's first load.
 */

/** An icosphere with shared vertices (~10.9k at detail 32), its unit
 *  directions, and a position buffer the form is written into. */
export function formSphere(detail = 32) {
  const base = new THREE.IcosahedronGeometry(1, detail);
  base.deleteAttribute("normal");
  base.deleteAttribute("uv");
  const geometry = mergeVertices(base);
  base.dispose();
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  const dirs = new Float32Array(pos.array as Float32Array);
  for (let i = 0; i < dirs.length; i += 3) {
    const l = Math.hypot(dirs[i]!, dirs[i + 1]!, dirs[i + 2]!) || 1;
    dirs[i]! /= l;
    dirs[i + 1]! /= l;
    dirs[i + 2]! /= l;
  }
  return { geometry, dirs, count: pos.count };
}

/** Scatter offsets and seeds for the kit's particle material, seeded so the
 *  particles are as deterministic as the form. Shares `position` with the
 *  mesh, so moving the form moves the points too. */
export function pointsFor(mesh: THREE.BufferGeometry, dirs: Float32Array) {
  const n = dirs.length / 3;
  const r = rng(7);
  const dir = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)
      .multiplyScalar(0.8)
      .add(new THREE.Vector3(dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]))
      .normalize()
      .multiplyScalar(1.2 + r() * 2.4);
    d.toArray(dir, i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", mesh.attributes.position!);
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  return g;
}

/**
 * The kit's warm-up (sculpture-canvas.tsx): every hidden child of `group`
 * is compiled on its own, each in its own scroll pause, so no single
 * blocking step is long and none starts mid-scroll. Resolves to false if
 * cancelled. Returns [promise, cancel].
 */
export function warmUp(
  gl: THREE.WebGLRenderer,
  group: THREE.Object3D,
  camera: THREE.Camera,
  scene: THREE.Scene,
): [Promise<boolean>, () => void] {
  let cancelled = false;
  let cancelIdle = () => {};
  const pause = () =>
    new Promise<void>((r) => {
      cancelIdle = whenScrollIdle(r);
    });
  const run = (async () => {
    for (const obj of [...group.children]) {
      await pause();
      if (cancelled) return false;
      obj.visible = true;
      await gl.compileAsync(obj, camera, scene);
      obj.visible = false;
    }
    return !cancelled;
  })();
  return [
    run,
    () => {
      cancelled = true;
      cancelIdle();
    },
  ];
}

/** Pause rendering while the canvas is off screen: returns a getter. */
export function watchVisible(el: Element) {
  let visible = false;
  const io = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
  });
  io.observe(el);
  return { visible: () => visible, stop: () => io.disconnect() };
}
