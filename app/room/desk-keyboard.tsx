"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { playKey } from "./key-sound";
import { KEYBOARD } from "./room-geometry";

/**
 * Room v7: the desk keyboard, a 65 % board — five rows of bevelled keycaps
 * on a thin aluminium case (the case is baked into the room; the caps are
 * here). One InstancedMesh: one draw call for all 68 caps.
 *
 * While the camera is at the computer, the real keyboard presses the
 * matching cap (by KeyboardEvent.code): it travels down, lights a little
 * from below, and comes back up when the key is released; a click on a cap
 * does the same (and an arrow, Enter or Esc cap drives the screen like the
 * real key). Frames are drawn only while a cap moves: nothing runs at rest.
 */
type Row = [code: string, width: number, tone?: number][];
/** tone: 0 light cap, 1 dark modifier, 2 the accent. */
const ROWS: Row[] = [
  [["Escape", 1, 2], ...digits(), ["Minus", 1], ["Equal", 1], ["Backspace", 2, 1], ["Delete", 1, 1]],
  [["Tab", 1.5, 1], ...letters("QWERTYUIOP"), ["BracketLeft", 1], ["BracketRight", 1], ["Backslash", 1.5], ["PageUp", 1, 1]],
  [["CapsLock", 1.75, 1], ...letters("ASDFGHJKL"), ["Semicolon", 1], ["Quote", 1], ["Enter", 2.25, 2], ["PageDown", 1, 1]],
  [["ShiftLeft", 2.25, 1], ...letters("ZXCVBNM"), ["Comma", 1], ["Period", 1], ["Slash", 1], ["ShiftRight", 1.75, 1], ["ArrowUp", 1, 1], ["End", 1, 1]],
  [
    ["ControlLeft", 1.25, 1],
    ["MetaLeft", 1.25, 1],
    ["AltLeft", 1.25, 1],
    ["Space", 6.25],
    ["AltRight", 1, 1],
    ["ContextMenu", 1, 1],
    ["ControlRight", 1, 1],
    ["ArrowLeft", 1, 1],
    ["ArrowDown", 1, 1],
    ["ArrowRight", 1, 1],
  ],
];
function digits(): Row {
  return [..."1234567890"].map((d) => [`Digit${d}`, 1]);
}
function letters(s: string): Row {
  return [...s].map((c) => [`Key${c}`, 1]);
}
/** Codes with no cap of their own on a 65 % board. */
const ALIAS: Record<string, string> = {
  Backquote: "Escape",
  NumpadEnter: "Enter",
  MetaRight: "ContextMenu",
  Home: "PageUp",
  Insert: "Delete",
};

/** The caps' places on the desk (world units), exported for tests. */
export function keyLayout() {
  const u = KEYBOARD.unit;
  const out: { code: string; x: number; z: number; w: number; tone: number }[] = [];
  ROWS.forEach((row, r) => {
    let at = -8;
    for (const [code, w, tone = 0] of row) {
      out.push({ code, x: KEYBOARD.x + (at + w / 2) * u, z: KEYBOARD.z + (r - 2) * u, w, tone });
      at += w;
    }
  });
  return out;
}

const TRAVEL = 0.0035;
const CAP_H = 0.0085;

/** A keycap: a square frustum (sculpted sides, a smaller top), flat-shaded. */
function capGeometry() {
  const u = KEYBOARD.unit;
  const g = new THREE.CylinderGeometry((u * 0.74) / Math.SQRT2, (u * 0.94) / Math.SQRT2, CAP_H, 4, 1).toNonIndexed();
  g.rotateY(Math.PI / 4);
  g.translate(0, CAP_H / 2, 0);
  g.computeVertexNormals();
  return g;
}

/** The caps' material: their own light (the room's, passed in as uLight),
 *  the screen's spill, and the backlight while pressed. */
export function keycapMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Color(1, 1, 1) },
      uSpill: { value: new THREE.Color(0, 0, 0) },
      uBack: { value: new THREE.Color("#ffb46a") },
    },
    vertexShader: /* glsl */ `
      attribute float aPress;
      attribute float aTone;
      varying vec3 vN;
      varying float vPress;
      varying float vTone;
      varying float vH;
      void main() {
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vPress = aPress;
        vTone = aTone;
        vH = position.y;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight, uSpill, uBack;
      varying vec3 vN;
      varying float vPress;
      varying float vTone;
      varying float vH;
      void main() {
        vec3 base = vTone > 1.5 ? vec3(0.62, 0.46, 0.27) : vTone > 0.5 ? vec3(0.2, 0.2, 0.21) : vec3(0.7, 0.68, 0.64);
        vec3 n = normalize(vN);
        // Top faces catch the light; the sculpted sides less, the front more.
        float shade = 0.42 + 0.5 * clamp(n.y, 0.0, 1.0) + 0.16 * clamp(n.z, 0.0, 1.0);
        vec3 c = base * (uLight * shade + uSpill * (0.35 + 0.65 * clamp(n.z, 0.0, 1.0)));
        // The backlight: from under the cap, strongest at its skirt.
        float skirt = 1.0 - smoothstep(0.0, ${(CAP_H * 0.8).toFixed(4)}, vH);
        c += uBack * vPress * (0.18 + 0.6 * skirt);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

type Props = {
  material: THREE.ShaderMaterial;
  /** The camera is at the computer: keys and clicks press caps. */
  active: boolean;
  /** Play the key sound. */
  sound: boolean;
  reduced: boolean;
};

const m4 = new THREE.Matrix4();
const SYNTH = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Escape"]);

/** The caps' state and their mesh data: plain mutable state outside React
 *  (nothing here re-renders). */
class KeyRig {
  layout = keyLayout();
  index = new Map(this.layout.map((k, i) => [k.code, i]));
  /** Per cap: where it is (0 up, 1 down) and where it is going. */
  v = new Float32Array(this.layout.length);
  goal = new Float32Array(this.layout.length);
  moving: number[] = [];
  geo = capGeometry();
  press = new THREE.InstancedBufferAttribute(new Float32Array(this.layout.length), 1);
  mesh: THREE.InstancedMesh | null = null;
  held: number | null = null;
  /** True while a cap's click dispatches its key: the cap is already down. */
  synthetic = false;
  constructor() {
    this.geo.setAttribute("aPress", this.press);
    this.geo.setAttribute("aTone", new THREE.InstancedBufferAttribute(Float32Array.from(this.layout.map((k) => k.tone)), 1));
  }
  attach(mesh: THREE.InstancedMesh | null) {
    this.mesh = mesh;
    if (!mesh) return;
    for (let i = 0; i < this.layout.length; i++) this.place(i);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  place(i: number) {
    const k = this.layout[i]!;
    m4.makeScale(k.w, 1, 1).setPosition(k.x, KEYBOARD.y - this.v[i]! * TRAVEL, k.z);
    this.mesh?.setMatrixAt(i, m4);
    this.press.setX(i, this.v[i]!);
  }
  /** Set a cap going down or up; true if the code has a cap. */
  set(code: string, down: boolean) {
    const i = this.index.get(ALIAS[code] ?? code);
    if (i === undefined) return false;
    this.goal[i] = down ? 1 : 0;
    if (!this.moving.includes(i)) this.moving.push(i);
    return true;
  }
  hold(i: number | null) {
    this.held = i;
  }
  /** The pointer left a held cap: it comes back up; its code, if any. */
  letGo() {
    const i = this.held;
    this.held = null;
    return i === null ? null : this.layout[i]!.code;
  }
  releaseAll() {
    for (let i = 0; i < this.goal.length; i++) if (this.goal[i]) this.set(this.layout[i]!.code, false);
  }
  /** Advance the moving caps; true while any still moves. */
  step(dt: number, reduced: boolean) {
    const mv = this.moving;
    if (!mv.length || !this.mesh) return false;
    for (let j = mv.length - 1; j >= 0; j--) {
      const i = mv[j]!;
      const goal = this.goal[i]!;
      const cur = this.v[i]!;
      // Down fast (a switch bottoms out), up a little slower (the spring).
      const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * (goal > cur ? 70 : 32));
      const next = Math.abs(goal - cur) < 0.01 ? goal : cur + (goal - cur) * k;
      this.v[i] = next;
      this.place(i);
      if (next === goal) mv.splice(j, 1);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.press.needsUpdate = true;
    return mv.length > 0;
  }
  /** An arrow, Enter or Esc cap drives the screen as the real key would. */
  dispatch(code: string) {
    if (!SYNTH.has(code)) return;
    this.synthetic = true;
    try {
      dispatchEvent(new KeyboardEvent("keydown", { key: code, code, bubbles: true }));
    } finally {
      this.synthetic = false;
    }
  }
  dispose() {
    this.geo.dispose();
  }
}

export function DeskKeyboard({ material, active, sound, reduced }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const rig = useMemo(() => new KeyRig(), []);
  useEffect(() => () => rig.dispose(), [rig]);
  const opts = useRef({ sound, invalidate });
  useEffect(() => {
    opts.current = { sound, invalidate };
  });
  const press = useMemo(
    () => (code: string, down: boolean, withSound = true) => {
      if (!rig.set(code, down)) return;
      if (down && withSound && opts.current.sound) playKey(code);
      opts.current.invalidate();
    },
    [rig],
  );

  // The real keyboard, while at the computer (and keys from the case page,
  // which the screen forwards as "room-key" events).
  useEffect(() => {
    if (!active) return;
    const down = (e: KeyboardEvent) => {
      if (!rig.synthetic && !e.repeat) press(e.code, true);
    };
    const up = (e: KeyboardEvent) => {
      if (!rig.synthetic) press(e.code, false);
    };
    const fwd = (e: Event) => {
      const d = (e as CustomEvent<{ code: string; down: boolean; repeat?: boolean }>).detail;
      if (!d.repeat) press(d.code, d.down);
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("room-key", fwd);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("room-key", fwd);
      // Leaving: every cap back up.
      rig.releaseAll();
      opts.current.invalidate();
    };
  }, [active, rig, press]);

  useFrame((_, dt) => {
    if (rig.step(dt, reduced)) invalidate();
  });

  const click = (e: ThreeEvent<PointerEvent>, down: boolean) => {
    if (!active || e.instanceId === undefined) return;
    e.stopPropagation();
    const code = rig.layout[e.instanceId]!.code;
    press(code, down);
    if (down) rig.dispatch(code);
  };
  return (
    <instancedMesh
      ref={(m) => rig.attach(m)}
      args={[rig.geo, material, rig.layout.length]}
      frustumCulled={false}
      onPointerDown={(e) => {
        if (!active) return;
        rig.hold(e.instanceId ?? null);
        click(e, true);
      }}
      onPointerUp={(e) => {
        if (!active) return;
        click(e, false);
        rig.hold(null);
      }}
      onPointerOut={() => {
        const code = rig.letGo();
        if (code) press(code, false, false);
      }}
      raycast={active ? THREE.InstancedMesh.prototype.raycast : () => null}
    />
  );
}
