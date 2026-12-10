"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Plan } from "./plan";
import { SCREEN_Y } from "./places";
import { ENTRANCE, easeInOut, entranceDone, W } from "./store";

/**
 * The clock: advances scene time and the entrance. Mounted first, so every
 * other frame callback sees this frame's time. The entrance only starts once
 * the shaders are compiled (`started`), so it never stutters on frame one.
 */
export function Clock({ started, onEntranceDone }: { started: boolean; onEntranceDone: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const fired = useRef(false);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    W.time += dt;
    if (!started) return;
    if (W.reduced || W.skip) W.entrance = Math.max(W.entrance, ENTRANCE.end);
    else if (!entranceDone()) {
      W.entrance += dt;
      invalidate();
    }
    if (entranceDone() && !fired.current) {
      fired.current = true;
      onEntranceDone();
    }
  });
  return null;
}

/** Shader warm-up: compile every material before the first visible frame. */
export function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let a = 0;
    let b = 0;
    const go = async () => {
      try {
        await gl.compileAsync(scene, camera);
      } catch {
        gl.compile(scene, camera);
      }
      a = requestAnimationFrame(() => {
        b = requestAnimationFrame(onReady);
      });
    };
    void go();
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

/**
 * Slow ambient motion (crystals bob, the lighthouse beam turns) at ~30 fps,
 * only while the visitor has done something in the last 20 s and the tab is
 * visible; then the loop sleeps. Nothing with reduced motion.
 */
export function Ambient() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (W.reduced) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible" && performance.now() - W.lastInput < 20000) invalidate();
    }, 1000 / 30);
    return () => window.clearInterval(id);
  }, [invalidate]);
  return null;
}

/**
 * The camera: flies in for the entrance, then follows the robot with
 * damping while it walks and eases to each place's framing when it arrives;
 * for a project close-up it moves in front of that kiosk's screen.
 * Reduced motion: cuts, no tweening.
 */
export function CameraRig({
  plan,
  index,
  arrived,
  closeup,
}: {
  plan: Plan;
  index: number;
  arrived: boolean;
  /** Kiosk index in close-up, or -1. */
  closeup: number;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const look = useRef(new THREE.Vector3());
  const placed = useRef(false);
  const tmp = useMemo(
    () => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }),
    [],
  );

  // The entrance flight: from high and far out, down onto the first place.
  const fly = useMemo(() => {
    const sp = plan.spots[index]!;
    const end = sp.focus.clone().add(sp.view);
    return new THREE.CatmullRomCurve3(
      [
        sp.focus.clone().add(new THREE.Vector3(16, 19, 24)),
        sp.focus.clone().add(new THREE.Vector3(9, 10, 15)),
        sp.focus.clone().add(new THREE.Vector3(3, 4.5, 9.5)),
        end,
      ],
      false,
      "centripetal",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the flight is planned once, from the first stop
  }, [plan]);

  useFrame(({ camera, size }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const sp = plan.spots[index]!;
    const { pos, look: want } = tmp;
    // Portrait screens see less sideways: back the camera off to match.
    const aspect = size.width / Math.max(1, size.height);
    const far = aspect < 1.2 ? 1 + (1.2 - aspect) * 1.0 : 1;

    if (!entranceDone() && !W.reduced) {
      const k = easeInOut(Math.min(1, W.entrance / ENTRANCE.fly));
      fly.getPoint(k, pos);
      const first = plan.spots[0]!.focus;
      tmp.a.set((first.x + plan.places.about.x) / 2, 0, 0.5);
      want.copy(tmp.a).lerp(sp.focus, easeInOut(Math.min(1, W.entrance / (ENTRANCE.fly * 0.9))));
      camera.position.copy(pos);
      look.current.copy(want);
      camera.lookAt(look.current);
      placed.current = true;
      return;
    }

    if (closeup >= 0) {
      const kp = plan.kiosks[closeup]!;
      // The screen sits left of the close-up panel (above it on phones).
      if (aspect < 1) {
        want.set(kp.x, SCREEN_Y - 0.75, kp.z);
        pos.set(kp.x, SCREEN_Y - 0.4, kp.z + 3.6);
      } else {
        want.set(kp.x + 0.85, SCREEN_Y, kp.z);
        pos.set(kp.x + 0.85, SCREEN_Y + 0.1, kp.z + 3.1);
      }
    } else if (!arrived && W.robotWalking) {
      want.copy(W.robot).add(tmp.b.set(0, 0.7, 0));
      pos.copy(want).add(tmp.b.set(0, 3.8, 7.8).multiplyScalar(far));
    } else {
      want.copy(sp.focus);
      // Portrait: keep the robot in the narrow frame too.
      if (aspect < 1) want.lerp(tmp.a.copy(sp.at).setY(0.8), 0.6);
      pos.copy(want).add(tmp.b.copy(sp.view).multiplyScalar(far));
    }

    if (W.reduced || !placed.current) {
      camera.position.copy(pos);
      look.current.copy(want);
      placed.current = true;
    } else {
      const lp = closeup >= 0 ? 3.2 : 2.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, pos.x, lp, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, pos.y, lp, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, pos.z, lp, dt);
      look.current.x = THREE.MathUtils.damp(look.current.x, want.x, lp + 0.8, dt);
      look.current.y = THREE.MathUtils.damp(look.current.y, want.y, lp + 0.8, dt);
      look.current.z = THREE.MathUtils.damp(look.current.z, want.z, lp + 0.8, dt);
      if (camera.position.distanceToSquared(pos) > 1e-5 || look.current.distanceToSquared(want) > 1e-5) invalidate();
    }
    camera.lookAt(look.current);
  });
  return null;
}

/** Keeps the speech bubble over the robot's head (writes to the DOM). */
export function BubbleAnchor({ target }: { target: RefObject<HTMLElement | null> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1.15, 0), []);
  useFrame(({ camera, size }) => {
    const el = target.current;
    if (!el) return;
    v.copy(W.robot).add(up).project(camera);
    const x = (v.x * 0.5 + 0.5) * size.width;
    const y = (-v.y * 0.5 + 0.5) * size.height;
    el.style.setProperty("--bx", `${Math.round(x)}px`);
    el.style.setProperty("--by", `${Math.round(y)}px`);
  });
  return null;
}
