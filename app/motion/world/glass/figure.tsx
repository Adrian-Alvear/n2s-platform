"use client";

import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { TierSettings } from "../premium/quality";
import { R, restingAt } from "../premium/rail";
import { withReveal, type RevealUniforms } from "../premium/reveal";
import type { GlassPlan } from "./plan";

/**
 * The guide: Quaternius' CC0 mannequin (Universal Animation Library), its
 * materials replaced by a mirror-chrome surface whose reflections come from
 * a live cube map of the scene, so the project screens slide across it as
 * it walks. Two states only, idle and a formal walk, cross-faded by speed;
 * at rest it turns slowly toward what the stop is about.
 */
const URL = "/models/guide/figure.glb";
const HEIGHT = 1.78;

function dress(root: THREE.Object3D, glass: THREE.Material, joints: THREE.Material) {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh);
  });
  meshes.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
  meshes.forEach((m, i) => {
    m.material = i === 0 ? glass : joints;
    m.frustumCulled = false;
    m.layers.enable(4);
  });
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const h = box.max.y - box.min.y || 1;
  const s = HEIGHT / h;
  return { scale: s, lift: -box.min.y * s };
}

function setLayers(o: THREE.Object3D, visible: boolean) {
  o.visible = visible;
}

function fade(a: THREE.AnimationAction | null | undefined, w: number, ts: number) {
  if (!a) return;
  a.setEffectiveWeight(w);
  a.setEffectiveTimeScale(ts);
}

export function Figure({ plan, tier, rise }: { plan: GlassPlan; tier: TierSettings; rise: RevealUniforms }) {
  const gltf = useGLTF(URL, false, true);
  const group = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const { actions, mixer } = useAnimations(gltf.animations, inner);

  const cube = useMemo(() => {
    if (tier.cube <= 64) return null;
    const rt = new THREE.WebGLCubeRenderTarget(tier.cube, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.1, 45, rt);
    cam.children.forEach((c) => c.layers.enable(3));
    return { rt, cam };
  }, [tier.cube]);

  const mats = useMemo(() => {
    const glass = new THREE.MeshPhysicalMaterial({
      color: "#e9edf3",
      metalness: 1,
      roughness: 0.06,
      envMap: cube?.rt.texture ?? null,
      envMapIntensity: 1.6,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    });
    const joints = new THREE.MeshPhysicalMaterial({ color: "#9aa1ad", metalness: 1, roughness: 0.12, envMap: cube?.rt.texture ?? null, envMapIntensity: 1.2 });
    // The figure materialises from the floor up (its own vertical front; no radial band).
    return { glass: withReveal(glass, rise), joints: withReveal(joints, rise) };
  }, [cube, rise]);

  const fit = useMemo(() => dress(gltf.scene, mats.glass, mats.joints), [gltf.scene, mats]);

  useEffect(() => {
    const idle = actions.Idle_Loop;
    const walk = actions.Walk_Formal_Loop;
    idle?.reset().play();
    walk?.reset().play();
    fade(idle, 1, 1);
    fade(walk, 0, 1);
    if (R.reduced) mixer.update(0);
  }, [actions, mixer]);

  const st = useRef({ heading: 0, walk: 0, last: new THREE.Vector3(), init: false, frame: 0, tmp: new THREE.Vector3(), chest: new THREE.Vector3() });
  const n = plan.stands.length;

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const s = st.current;
    const d = Math.min(dt, 1 / 20);
    const t = n <= 1 ? 0 : THREE.MathUtils.clamp(R.p / (n - 1), 0, 1);
    plan.path.getPoint(t, s.tmp);
    s.tmp.y = 0;
    const speed = s.init ? s.tmp.distanceTo(s.last) / Math.max(d, 1e-4) : 0;
    s.last.copy(s.tmp);
    g.position.copy(s.tmp);

    // Heading: along the path while walking; at rest, a slow turn toward the stop's subject.
    let goal = s.heading;
    const at = restingAt();
    if (speed > 0.05 && !R.reduced) {
      const tan = plan.path.getTangent(t);
      const dir = Math.sign(R.v) || 1;
      goal = Math.atan2(tan.x * dir, tan.z * dir);
    } else {
      const k = at >= 0 ? at : Math.round(R.p);
      const f = plan.stands[k].face;
      goal = Math.atan2(f.x - s.tmp.x, f.z - s.tmp.z);
    }
    if (!s.init || R.reduced) s.heading = goal;
    else {
      let diff = goal - s.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      s.heading += diff * (1 - Math.exp(-d * (speed > 0.05 ? 4 : 1.1)));
    }
    g.rotation.y = s.heading;
    s.init = true;

    // Two states, cross-faded by speed; the walk's cadence follows the ground speed.
    if (!R.reduced) {
      const target = THREE.MathUtils.smoothstep(speed, 0.05, 0.6);
      s.walk += (target - s.walk) * (1 - Math.exp(-d * 5));
      fade(actions.Walk_Formal_Loop, s.walk, THREE.MathUtils.clamp(speed / 1.25, 0.6, 1.4));
      fade(actions.Idle_Loop, 1 - s.walk, 1);
      mixer.update(d);
    }

    // Live reflections: a cube map from the chest, often while things move, rarely at rest.
    if (cube) {
      s.frame++;
      const busy = speed > 0.02 || R.intro || Math.abs(R.v) > 1e-3;
      if (s.frame % (busy ? 2 : 12) === 0) {
        s.chest.copy(g.position).setY(1.25);
        cube.cam.position.copy(s.chest);
        setLayers(g, false);
        cube.cam.update(state.gl, state.scene);
        setLayers(g, true);
      }
    }
  });

  return (
    <group ref={group}>
      <group ref={inner} scale={fit.scale} position-y={fit.lift}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  );
}

useGLTF.preload(URL, false, true);
