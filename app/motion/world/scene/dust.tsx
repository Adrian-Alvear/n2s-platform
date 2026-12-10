"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { W } from "./store";
import { blobTexture } from "./textures";

/**
 * Dust puffs: a fixed pool of soft sprites. Footsteps, the robot's landing
 * and the truck's wheels call `puff`; each one swells, rises a little and
 * fades in ~0.7 s. Nothing is spawned with reduced motion.
 */
const POOL = 28;
const LIFE = 0.75;
type Puff = { x: number; y: number; z: number; t0: number; size: number; dx: number; dz: number };
const ring: (Puff | null)[] = Array.from({ length: POOL }, () => null);
let seed = 0;

export function puff(at: THREE.Vector3, size = 0.3) {
  if (W.reduced) return;
  seed++;
  const a = Math.sin(seed * 91.7) * 10;
  ring[seed % POOL] = { x: at.x, y: at.y + 0.05, z: at.z, t0: W.time, size, dx: Math.cos(a) * 0.25, dz: Math.sin(a) * 0.25 };
}

export function Dust() {
  const invalidate = useThree((s) => s.invalidate);
  const tex = useMemo(() => blobTexture("rgba(201,190,170,0.55)", "rgba(201,190,170,0)"), []);
  const mats = useMemo(
    () => Array.from({ length: POOL }, () => new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })),
    [tex],
  );
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useEffect(
    () => () => {
      tex.dispose();
      mats.forEach((m) => m.dispose());
      ring.fill(null);
    },
    [tex, mats],
  );

  useFrame(() => {
    let alive = false;
    for (let i = 0; i < POOL; i++) {
      const s = refs.current[i];
      if (!s) continue;
      const p = ring[i];
      const age = p ? (W.time - p.t0) / LIFE : 2;
      if (!p || age >= 1) {
        s.visible = false;
        continue;
      }
      alive = true;
      s.visible = true;
      const k = 1 - (1 - age) ** 2;
      s.position.set(p.x + p.dx * k, p.y + 0.25 * k, p.z + p.dz * k);
      s.scale.setScalar(p.size * (0.5 + k));
      s.material.opacity = 0.7 * (1 - age);
    }
    if (alive) invalidate();
  });

  return (
    <group>
      {mats.map((m, i) => (
        <sprite
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          material={m}
          visible={false}
          renderOrder={3}
        />
      ))}
    </group>
  );
}
