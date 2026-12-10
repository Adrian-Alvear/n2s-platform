"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { HEX, type Tile } from "./plan";
import { spring, springDone, W } from "./store";

const COLORS: Record<Tile["kind"], string[]> = {
  ground: ["#20232c", "#23262f", "#1e2129"],
  road: ["#3b404c", "#40444f"],
  plaza: ["#2e323c", "#32363f"],
  rim: ["#15171e", "#181a21"],
};
const DEPTH = 1.4;
/** When the tiles rise during the entrance (s): first at RISE_AT, last at +RISE_SPAN. */
const RISE_AT = 0.25;
const RISE_SPAN = 1.7;

/**
 * The ground: one instanced mesh of hexagonal prisms. During the entrance
 * each tile springs up from below in rings from the centre; after that the
 * matrices are final and the mesh costs nothing per frame.
 */
export function Island({ tiles }: { tiles: Tile[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(HEX * 0.97, HEX * 0.97, DEPTH, 6, 1);
    g.translate(0, -DEPTH / 2, 0);
    g.rotateY(Math.PI / 6);
    return g;
  }, []);
  const done = useRef(false);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    tiles.forEach((t, i) => {
      const pal = COLORS[t.kind];
      m.setColorAt(i, c.set(pal[i % pal.length]!));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    done.current = false;
  }, [tiles]);

  useFrame(() => {
    const m = ref.current;
    if (!m || done.current) return;
    const o = new THREE.Object3D();
    let all = true;
    tiles.forEach((t, i) => {
      const x = W.entrance - (RISE_AT + t.order * RISE_SPAN);
      const k = W.reduced ? 1 : spring(x, 10, 0.45);
      if (!W.reduced && !springDone(x, 10, 0.45)) all = false;
      o.position.set(t.x, t.y - 3.2 * (1 - k), t.z);
      o.scale.setScalar(x <= 0 && !W.reduced ? 0.0001 : 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    if (all) done.current = true;
    else invalidate();
  });

  return (
    <instancedMesh ref={ref} args={[geo, undefined, tiles.length]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.95} flatShading />
    </instancedMesh>
  );
}

/**
 * Wraps a prop so it drops into place during the entrance: from above,
 * with a springy settle and a little squash. `at` is when it starts (s).
 */
export function Drop({ at, children, height = 4 }: { at: number; children: ReactNode; height?: number }) {
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const settled = useRef(false);
  useFrame(() => {
    const el = g.current;
    if (!el || settled.current) return;
    const x = W.entrance - at;
    if (W.reduced || springDone(x, 11, 0.4)) {
      el.position.y = 0;
      el.scale.set(1, 1, 1);
      el.visible = true;
      settled.current = true;
      return;
    }
    const k = spring(x, 11, 0.4);
    el.visible = x > 0;
    el.position.y = height * (1 - k);
    // Squash on the first contact, stretch while falling.
    const sq = x > 0 ? Math.max(-0.12, Math.min(0.12, (k - 1) * -0.6)) : 0;
    el.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    invalidate();
  });
  return (
    <group ref={g} visible={false}>
      {children}
    </group>
  );
}
