"use client";

import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { puff } from "./dust";
import { type Plan, roadAt, roadTangent } from "./plan";
import { ENTRANCE, entranceDone, W } from "./store";
import { blobTexture } from "./textures";

/**
 * The guide: Kenney's Mini Characters robot (CC0, public/models/guide).
 * Walks the road between stops with its own walk/run clips, turns along the
 * road, kicks up dust, then faces the camera and waves. In the entrance it
 * drops in from above and lands with a squash. Reduced motion: placed at
 * each stop facing you — no walk, no turn, no wave, no dust.
 */
const URL = "/models/guide/robot.glb";
const HEIGHT = 0.95;
const IDLE_SECONDS = 4;
const WAVE_SECONDS = 1.8;

type Clip = "idle" | "walk" | "sprint";

function angleTo(from: number, to: number, maxStep: number) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep;
}
function angleDiff(a: number, b: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export function Robot({
  plan,
  index,
  onArrive,
  onClick,
}: {
  plan: Plan;
  index: number;
  onArrive: (i: number) => void;
  onClick: () => void;
}) {
  const gltf = useLoader(GLTFLoader, URL);
  const invalidate = useThree((s) => s.invalidate);
  const body = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);

  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const s = HEIGHT / Math.max(0.001, box.max.y - box.min.y);
    return { scale: s, y: -box.min.y * s };
  }, [gltf]);

  const rig = useMemo(() => {
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const actions = {} as Record<Clip, THREE.AnimationAction>;
    for (const name of ["idle", "walk", "sprint"] as Clip[]) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, name);
      if (clip) actions[name] = mixer.clipAction(clip);
    }
    const arm = gltf.scene.getObjectByName("arm-right") ?? null;
    return { mixer, actions, arm, armRest: arm ? arm.quaternion.clone() : null };
  }, [gltf]);

  const st = useRef({
    d: plan.stopDist[index] ?? 0,
    target: plan.stopDist[index] ?? 0,
    targetIndex: index,
    heading: 0,
    walking: false,
    clip: null as Clip | null,
    wave: WAVE_SECONDS,
    awakeUntil: 0,
    nextPuff: 0,
    landed: false,
    waved: false,
    announced: false,
  });

  const play = (clip: Clip, fade: number) => {
    const s = st.current;
    if (s.clip === clip) return;
    const next = rig.actions[clip];
    if (!next) return;
    next.reset().setEffectiveWeight(1).play();
    const prev = s.clip ? rig.actions[s.clip] : null;
    if (prev && fade > 0) prev.crossFadeTo(next, fade, false);
    else if (prev) prev.stop();
    s.clip = clip;
  };

  useEffect(() => {
    play("idle", 0);
    invalidate();
    return () => {
      rig.mixer.stopAllAction();
      document.body.style.cursor = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only
  }, [rig]);

  useEffect(() => {
    const s = st.current;
    s.target = plan.stopDist[index] ?? 0;
    s.targetIndex = index;
    if (W.reduced) {
      s.d = s.target;
      s.heading = 0;
      onArrive(index);
    }
    invalidate();
  }, [index, plan, invalidate, onArrive]);

  const P = useMemo(() => new THREE.Vector3(), []);
  const T = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const s = st.current;
    const dt = Math.min(rawDt, 1 / 20);
    let awake = false;
    let y = 0;
    let squash = 0;

    if (!entranceDone() && !W.reduced) {
      // The entrance: hidden, then a drop from above, a squash, a wave.
      const t = W.entrance;
      const fall = (t - ENTRANCE.robotDrop) / (ENTRANCE.robotLand - ENTRANCE.robotDrop);
      if (fall < 0) y = 99;
      else if (fall < 1) y = 6 * (1 - fall * fall);
      else {
        const since = t - ENTRANCE.robotLand;
        squash = Math.exp(-since * 9) * Math.cos(since * 22) * 0.22;
        if (!s.landed) {
          s.landed = true;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            puff(P.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25).add(roadAt(plan, s.d, T)), 0.45);
          }
        }
        if (t >= ENTRANCE.wave && !s.waved) {
          s.waved = true;
          s.wave = 0;
        }
      }
      play("idle", 0);
      rig.mixer.update(dt);
      awake = true;
    } else if (W.reduced) {
      s.d = s.target;
      s.heading = 0;
      play("idle", 0);
      rig.mixer.setTime(0);
      if (!s.announced) {
        s.announced = true;
        onArrive(s.targetIndex);
      }
    } else {
      if (!s.announced) {
        s.announced = true;
        s.awakeUntil = W.time + IDLE_SECONDS;
        onArrive(s.targetIndex);
      }
      const dd = s.target - s.d;
      if (Math.abs(dd) > 0.01) {
        const dir = Math.sign(dd);
        roadTangent(plan, s.d, T).multiplyScalar(dir);
        const want = Math.atan2(T.x, T.z);
        s.heading = angleTo(s.heading, want, 9 * dt);
        const facing = angleDiff(s.heading, want) < 0.5;
        const remaining = Math.abs(dd);
        const speed = remaining > 5 ? 4.0 : Math.max(1.6, Math.min(2.2, remaining * 1.6));
        if (facing) s.d += dir * Math.min(remaining, speed * dt);
        const clip: Clip = speed > 3 ? "sprint" : "walk";
        play(clip, 0.2);
        rig.actions[clip]?.setEffectiveTimeScale(clip === "walk" ? speed / 1.45 : speed / 3.4);
        s.walking = true;
        s.wave = WAVE_SECONDS;
        awake = true;
        if (facing && W.time > s.nextPuff) {
          s.nextPuff = W.time + (clip === "sprint" ? 0.14 : 0.26);
          puff(roadAt(plan, s.d, P), clip === "sprint" ? 0.42 : 0.3);
        }
      } else {
        if (s.walking) {
          s.walking = false;
          s.d = s.target;
          s.wave = 0;
          s.awakeUntil = W.time + IDLE_SECONDS;
          onArrive(s.targetIndex);
        }
        play("idle", 0.25);
        s.heading = angleTo(s.heading, 0, 6 * dt);
        if (s.heading !== 0 || W.time < s.awakeUntil) awake = true;
      }
      rig.mixer.update(dt);
    }
    W.robotWalking = s.walking;

    // The wave, layered over the clip (right arm up, hand swinging).
    if (rig.arm && rig.armRest) {
      if (!W.reduced && s.wave < WAVE_SECONDS) {
        s.wave += dt;
        const k = s.wave / WAVE_SECONDS;
        const env = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4);
        const swing = Math.sin(s.wave * 11) * 0.3;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (-1.15 + swing) * env));
        rig.arm.quaternion.copy(rig.armRest).multiply(q);
        awake = true;
      } else if (!s.clip || !rig.actions[s.clip]?.getClip().tracks.some((t) => t.name.startsWith("arm-right"))) {
        rig.arm.quaternion.copy(rig.armRest);
      }
    }

    roadAt(plan, s.d, P);
    W.robot.set(P.x, y < 50 ? y : 0, P.z);
    if (body.current) {
      body.current.position.set(P.x, 0, P.z);
      body.current.rotation.y = s.heading;
      body.current.visible = y < 50;
    }
    if (lift.current) {
      lift.current.position.y = y < 50 ? y : 0;
      lift.current.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    }
    if (shadow.current) {
      shadow.current.position.set(P.x, 0.02, P.z);
      const k = y < 50 ? 1 / (1 + y * 0.35) : 0;
      shadow.current.scale.setScalar(Math.max(0.001, k));
    }
    if (awake) invalidate();
  });

  const shadowTex = useMemo(() => blobTexture("rgba(0,0,0,0.75)"), []);
  useEffect(() => () => shadowTex.dispose(), [shadowTex]);

  return (
    <>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[0.95, 0.95]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group
        ref={body}
        visible={false}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        <group ref={lift}>
          <mesh position={[0, HEIGHT / 2, 0]}>
            <cylinderGeometry args={[0.36, 0.36, HEIGHT * 1.1, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <group scale={fit.scale} position={[0, fit.y, 0]}>
            <primitive object={gltf.scene} />
          </group>
        </group>
      </group>
    </>
  );
}
