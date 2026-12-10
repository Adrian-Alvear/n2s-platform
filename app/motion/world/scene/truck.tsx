"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { puff } from "./dust";
import type { Plan } from "./plan";
import { W } from "./store";
import { blobTexture } from "./textures";

/**
 * K12's idea as the way the screens arrive: the first time the robot heads
 * into Work, a small flatbed truck drives along the lane behind the kiosks
 * with a stack of screens. As it passes each kiosk, that kiosk's screen
 * springs up and powers on, and the stack on the bed gets one shorter.
 * Wheels spin by distance, the body bobs, dust kicks up behind.
 */
const RUN = 11; // seconds from one end of the lane to the other (off the island both ends)
const R = 0.17;

export function Truck({ plan }: { plan: Plan }) {
  const g = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const wheels = useRef<(THREE.Mesh | null)[]>([]);
  const stack = useRef<(THREE.Mesh | null)[]>([]);
  const invalidate = useThree((s) => s.invalidate);
  const n = plan.kiosks.length;
  const P = useMemo(() => new THREE.Vector3(), []);
  const last = useRef({ x: plan.truckFrom.x, puff: 0 });
  const shadow = useMemo(() => blobTexture("rgba(0,0,0,0.8)"), []);

  useFrame(() => {
    const el = g.current;
    if (!el) return;
    if (W.truck < 0 || W.reduced) {
      el.visible = false;
      return;
    }
    const t = W.time - W.truck;
    if (t > RUN + 0.2) {
      el.visible = false;
      return;
    }
    el.visible = true;
    // A steady cruise past the kiosks; it starts and ends off the island.
    const k = Math.min(1, t / RUN);
    P.lerpVectors(plan.truckFrom, plan.truckTo, k);
    el.position.copy(P);
    const dx = P.x - last.current.x;
    last.current.x = P.x;
    wheels.current.forEach((w) => {
      if (w) w.rotation.y += dx / R;
    });
    if (body.current) body.current.position.y = Math.abs(Math.sin(t * 14)) * 0.015;
    // Deliveries: each kiosk as the bed passes it.
    let left = 0;
    plan.kiosks.forEach((kp, i) => {
      if (W.delivered[i]! < 0 && P.x - 0.3 <= kp.x) W.delivered[i] = W.time;
      if (W.delivered[i]! < 0) left++;
    });
    stack.current.forEach((m, i) => {
      if (m) m.visible = i < left;
    });
    if (Math.abs(dx) > 0.001 && W.time > last.current.puff) {
      last.current.puff = W.time + 0.12;
      puff(new THREE.Vector3(P.x + 1.1, 0, P.z + (Math.random() - 0.5) * 0.3), 0.38);
    }
    invalidate();
  });

  const wheelPos: [number, number, number][] = [
    [-0.55, R, 0.34],
    [-0.55, R, -0.34],
    [0.6, R, 0.34],
    [0.6, R, -0.34],
  ];

  return (
    <group ref={g} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} renderOrder={1}>
        <planeGeometry args={[2.6, 1.3]} />
        <meshBasicMaterial map={shadow} transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* chassis + bed */}
        <mesh position={[0.1, R + 0.12, 0]}>
          <boxGeometry args={[1.9, 0.1, 0.66]} />
          <meshStandardMaterial color="#2a2e39" roughness={0.7} />
        </mesh>
        {/* cab, facing -x (the way it drives) */}
        <mesh position={[-0.6, R + 0.42, 0]}>
          <boxGeometry args={[0.6, 0.52, 0.64]} />
          <meshStandardMaterial color="#c9ccd4" roughness={0.5} flatShading />
        </mesh>
        <mesh position={[-0.91, R + 0.5, 0]}>
          <planeGeometry args={[0.5, 0.26]} />
          <meshStandardMaterial color="#0d1018" roughness={0.2} metalness={0.5} side={THREE.DoubleSide} />
        </mesh>
        {[0.22, -0.22].map((z) => (
          <mesh key={z} position={[-0.91, R + 0.25, z]}>
            <boxGeometry args={[0.02, 0.07, 0.1]} />
            <meshBasicMaterial color="#ffe2b0" toneMapped={false} />
          </mesh>
        ))}
        {/* the stack of screens on the bed */}
        {Array.from({ length: n }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              stack.current[i] = el;
            }}
            position={[0.4, R + 0.22 + i * 0.075, 0]}
            rotation={[0, (i % 2 ? 1 : -1) * 0.04, 0]}
          >
            <boxGeometry args={[1.0, 0.06, 0.56]} />
            <meshStandardMaterial color={i % 2 ? "#14161d" : "#1b1e27"} roughness={0.4} metalness={0.3} />
          </mesh>
        ))}
      </group>
      {wheelPos.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            wheels.current[i] = el;
          }}
          position={p}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[R, R, 0.12, 8]} />
          <meshStandardMaterial color="#0c0d11" roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
}
