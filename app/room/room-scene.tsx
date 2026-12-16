"use client";

import { Html } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Project } from "../motion/projects";
import { AxaDemo } from "./axa-demo";
import { fadeIntro, INTRO_SECONDS, lampIntro } from "./intro";
import { boardStroke, drawBoard, drawPhone, drawTablet, paintBoard, type Board } from "./room-canvas";
import { available, screenMode, type Act } from "./discover";
import type { AboutInfo, Features, Panel, RoomState, Tier } from "./room-entry";
import {
  BLIND_TOP,
  buildRoomAsync,
  type RoomGeometry,
  CHAIR_AT,
  RECORD_AT,
  SIDE_LIGHT,
  channels,
  disposeRoom,
  FIGURE_SLOTS,
  figureSlot,
  ID,
  LAMP_BULB,
  SCREEN,
  SPOTS,
  WHITEBOARD,
  WINDOW,
  LEFT,
  PENDANTS,
  floorLampRig,
  NO_DECOR,
  SLATS,
  type Decor,
  type FloorLampKind,
  TRACK_SPOTS,
  LED,
  KEYBOARD,
} from "./room-geometry";
import {
  applyLighting,
  setPracticalRig,
  clonePalette,
  coneMaterial,
  HALO_COLORS,
  haloMaterial,
  lightOf,
  loadDetail,
  nightAt,
  PALETTES,
  paletteAt,
  PRACTICAL,
  roomMaterial,
} from "./room-material";
import { DEFAULT_LIGHTS, toneTint, type RGB, type Tones } from "./light-tones";
import { ScreenBar } from "./screen-bar";
import { NEW_TAB, ScreenBrowser, type BrowserHandle } from "./screen-browser";
import { ScreenK15 } from "./screen-k15";
import { DeskKeyboard, keycapMaterial } from "./desk-keyboard";
import { closePose, FOV } from "./close-pose";
import type { HoverTip } from "./hover-tip";
import { ScreenSite, type ScreenPage } from "./screen-site";
import { slotStates, type StudioStatus } from "./studio-status";
import "./signature.css";

/**
 * The studio corner (loaded only after "Enter the studio", via next/dynamic).
 *
 * Perf rules (docs/perf.md, the film's lessons): frameloop "demand" — a
 * frame is drawn only while something eases (camera, an object, the tour,
 * the entrance) or a uniform changes, plus a slow 10 fps tick while
 * live-studio workers type; DPR capped by the quality tier; lighting is
 * baked into vertex channels and mixed by one ShaderMaterial
 * (room-material.ts), so the lamp, the hour and hover are uniform writes;
 * every program is compiled with compileAsync while the scene is hidden,
 * then the canvas is revealed after its first real frame; no
 * post-processing. Detail textures load after the reveal, into the same
 * samplers, so they never recompile anything.
 */
export type View = "wide" | "screen" | "tour" | "board";

/** v5 frames a little wider and higher, for the ceiling and its lights. */
const WIDE = {
  pos: new THREE.Vector3(2.55, 1.85, 2.15),
  target: new THREE.Vector3(-0.6, 1.05, -1.6),
};
const FLY_SECONDS = 1.15;
/** The push-in to the monitor: slower, the view turning before the dolly. */
const PUSH_SECONDS = 1.75;

/** Wide view, backed off on tall screens so the corner still fits. */
function widePose(aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  target.copy(WIDE.target);
  const back = Math.max(1, Math.pow(1.4 / aspect, 0.6));
  pos.copy(WIDE.pos).sub(WIDE.target).multiplyScalar(back).add(WIDE.target);
}

/** Face the screen. `full`: the close-up at the desk (closePose). */
function screenPose(aspect: number, pos: THREE.Vector3, target: THREE.Vector3, full: boolean) {
  if (full) return closePose(aspect, pos, target);
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const m = full ? 1.0 : 1.18;
  const dist = Math.max((SCREEN.height * m) / 2 / t, (SCREEN.width * (full ? 1.0 : 1.08)) / 2 / (t * aspect));
  target.copy(SCREEN.center);
  pos.copy(SCREEN.center);
  pos.z += dist * (full ? 1.004 : 1);
}

/** Face the whiteboard, close enough to draw on it. */
function boardPose(aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const dist = Math.max((WHITEBOARD.h * 1.3) / 2 / t, (WHITEBOARD.w * 1.15) / 2 / (t * aspect));
  target.set(WHITEBOARD.x, WHITEBOARD.y, WHITEBOARD.z);
  pos.set(WHITEBOARD.x, WHITEBOARD.y - 0.04, WHITEBOARD.z + dist);
}

/** Scroll tour: a smooth path around the room, ending facing the desk. */
const TOUR = {
  pos: new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(2.55, 1.85, 2.15),
      new THREE.Vector3(1.1, 1.75, 0.9),
      new THREE.Vector3(-0.5, 1.6, 0.1),
      new THREE.Vector3(-0.9, 1.5, -0.75),
      new THREE.Vector3(0.75, 1.3, -0.45),
      new THREE.Vector3(0.05, 1.32, 0.15),
    ],
    false,
    "centripetal",
  ),
  target: new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.3, 0.92, -1.6),
      new THREE.Vector3(-2.3, 1.45, -1.0),
      new THREE.Vector3(-2.0, 1.4, -1.4),
      new THREE.Vector3(-1.5, 1.45, -2.1),
      new THREE.Vector3(-0.5, 0.95, -1.7),
      new THREE.Vector3(0.05, 1.02, -1.75),
    ],
    false,
    "centripetal",
  ),
  stops: 5,
};
function tourPose(p: number, aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  TOUR.pos.getPoint(p, pos);
  TOUR.target.getPoint(p, target);
  // Narrow screens: step back along the view line.
  const back = Math.max(1, Math.pow(1.2 / aspect, 0.5));
  if (back > 1) pos.sub(target).multiplyScalar(back).add(target);
}

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** Softer at both ends: the push-in. */
const easeQuint = (x: number) => (x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const smooth = THREE.MathUtils.smoothstep;

/** Where the first-visit hint dots sit (the egg has none: it is hidden). */
const HINTS: [Act, THREE.Vector3][] = [
  ["lamp", SPOTS.lamp],
  ["blind", SPOTS.blind],
  ["switch", SPOTS.switch],
  ["chair", SPOTS.chair],
  ["record", SPOTS.record],
  ["drawer", SPOTS.drawer],
  ["board", SPOTS.whiteboard],
  ["pendants", SPOTS.pendants],
  ["floorlamp", SPOTS.floorLamp],
  ["track", SPOTS.track],
  ["led", SPOTS.led],
];
const hintOn = (a: Act, f: Features) => available(a, f);
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
/** v8: hover timers — leaving waits a moment (hysteresis); a tap's label
 *  hides on its own. Plain state outside React. */
class HoverGate {
  private off = 0;
  private tip = 0;
  later(fn: () => void, ms: number) {
    clearTimeout(this.off);
    this.off = window.setTimeout(fn, ms);
  }
  tipLater(fn: () => void, ms: number) {
    clearTimeout(this.tip);
    this.tip = window.setTimeout(fn, ms);
  }
  cancel() {
    clearTimeout(this.off);
    clearTimeout(this.tip);
  }
}
/** Ease a stored value toward a goal (no allocation): flags `moving`. */
function approach<K extends string | number>(store: Record<K, number> & { moving?: boolean }, k: K, goal: number, rate: number, eps: number) {
  const cur = store[k] ?? 0;
  const next = Math.abs(goal - cur) < eps ? goal : cur + (goal - cur) * rate;
  store[k] = next as never;
  if (next !== goal) store.moving = true;
  return next;
}
/** The LED strip's muted drift: warm amber → rose → violet → back. */
const LED_STOPS = [new THREE.Color("#d9a67a"), new THREE.Color("#c28a9a"), new THREE.Color("#9686c4"), new THREE.Color("#c28a9a")];
function ledColor(m: THREE.ShaderMaterial, cycle: number) {
  const k = (((cycle % 1) + 1) % 1) * LED_STOPS.length;
  const i = Math.floor(k);
  const t = k - i;
  const s = t * t * (3 - 2 * t);
  (m.uniforms.uLed!.value as THREE.Color).copy(LED_STOPS[i]!).lerp(LED_STOPS[(i + 1) % LED_STOPS.length]!, s);
}
/** Clicking anywhere on the window works the blind: an unseen hit area. */
const HIT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });

/** Mutations of three objects kept outside components (the hooks lint
 *  can't see that three objects are mutable by design). */
const setCursor = (el: HTMLElement, c: string) => {
  el.style.cursor = c;
};
const setUniform = (m: THREE.ShaderMaterial, k: string, v: number) => {
  m.uniforms[k]!.value = v;
};
/** A linear RGB triple as a colour (three's working space is linear). */
const tinted = (c: RGB) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace);
const setColor = (m: THREE.ShaderMaterial, k: string, c: THREE.Color) => {
  (m.uniforms[k]!.value as THREE.Color).copy(c);
};
const refresh = (t: THREE.Texture | null | undefined) => {
  if (t) t.needsUpdate = true;
};
type Pen = { on: boolean; last: [number, number] };
/** A pen move on the board: true when a stroke was drawn. */
function penMove(pen: Pen, canvas: HTMLCanvasElement, p: [number, number], start: boolean) {
  if (start) {
    pen.on = true;
    pen.last = p;
  }
  if (!pen.on) return false;
  boardStroke(canvas, pen.last, p);
  pen.last = p;
  return true;
}
const penUp = (pen: Pen) => {
  pen.on = false;
};

type Props = {
  view: View;
  arrived: View;
  reduced: boolean;
  projects: Project[];
  screenPx: number;
  page: ScreenPage;
  focusKey: number;
  features: Features;
  tier: Tier;
  hour: number;
  lampOn: boolean;
  ember: boolean;
  studio: StudioStatus | null;
  about: AboutInfo;
  board: Board;
  /** v4: the room's movable things, the browser's path, the phone layout,
   *  and which discoverables are found (for the hint dots). */
  room: RoomState;
  path: string;
  phone: boolean;
  found: Set<Act>;
  screenSeen: boolean;
  /** v8: which standing lamp stands left of the window (Dev panel). */
  floorKind?: FloorLampKind;
  /** v9: the slat wall, the plants, the plank floor (Dev panel). */
  decor?: Decor;
  /** v9: the visitor's light tones, per light (the Lights panel). */
  tones?: Tones;
  /** v7: the desk keyboard plays its sound (sound on, key sound on). */
  keySound: boolean;
  /** v7: the screen's sound switch (state and toggle). */
  soundUi?: { label: string; toggle: () => void };
  /** v7 phones: open K15 full screen from the monitor. */
  onExpand?: () => void;
  onAct: (a: Act) => void;
  onPath: (p: string) => void;
  onEscape: () => void;
  onStandUp: () => void;
  boardClear: number;
  onReady: () => void;
  onArrive: (v: View) => void;
  onPickScreen: () => void;
  onPickProject: (slug: string) => void;
  onGo: (p: ScreenPage) => void;
  onToggleLamp: () => void;
  onPanel: (p: Panel) => void;
  onHover: (tip: HoverTip | null) => void;
  onTourEnd: (end: boolean) => void;
};

/** What the room's geometry is built from (the look, the project objects,
 *  the standing lamp, the v9 furnishings), kept stable between renders. */
function useBuildArgs(props: Props) {
  const { features, projects } = props;
  const look = useMemo(() => ({ premium: features.premium, warm: features.warm && features.premium }), [features.premium, features.warm]);
  const slugs = useMemo(() => (features.things ? projects.map((p) => p.slug) : []), [features.things, projects]);
  const floorKind: FloorLampKind = props.floorKind ?? "arc";
  const d = props.decor ?? NO_DECOR;
  const decor = useMemo(() => ({ slats: d.slats, plants: d.plants, planks: d.planks }), [d.slats, d.plants, d.planks]);
  return { look, slugs, floorKind, decor, books: projects.length };
}

/** v10: builds the room's geometry in short slices (buildRoomAsync), then
 *  shows the room. Built in one go it was the longest task on entering
 *  (about 0.7 s on a throttled phone); sliced, the page stays responsive
 *  and nothing waits on it but the room itself. A rebuild (a Dev-panel
 *  switch) keeps the old room on screen until the new one is ready. */
function RoomLoader(props: Props) {
  const { look, slugs, floorKind, decor, books } = useBuildArgs(props);
  const [geo, setGeo] = useState<RoomGeometry | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    buildRoomAsync(ctl.signal, books, look, slugs, floorKind, decor).then(setGeo);
    return () => ctl.abort();
  }, [books, look, slugs, floorKind, decor]);
  return geo ? <Room {...props} geo={geo} /> : null;
}

function Room(props: Props & { geo: RoomGeometry }) {
  const { view, reduced, projects, screenPx, page, features, hour, lampOn, studio, ember, tier, geo } = props;
  const { gl, scene, camera, invalidate, size } = useThree();
  const root = useRef<THREE.Group>(null);
  const { look, floorKind, decor } = useBuildArgs(props);
  const warm = look.warm;
  const mode = screenMode(features);
  const fullScreen = mode !== "legacy";
  const floorRig = useMemo(() => floorLampRig(floorKind), [floorKind]);
  const tones = props.tones ?? DEFAULT_LIGHTS.tones;
  // The previous geometry goes once its replacement is on screen.
  useEffect(() => () => disposeRoom(geo), [geo]);
  const mats = useMemo(
    () => {
      const room = roomMaterial();
      setPracticalRig(room, { pendants: PENDANTS, floor: floorLampRig("arc").bulb, track: TRACK_SPOTS });
      (room.uniforms.uSlat!.value as THREE.Vector3).set(SLATS.z0, SLATS.pitch, SLATS.width / SLATS.pitch);
      return { room, keys: keycapMaterial(), halo: haloMaterial(), cone: coneMaterial(), term: haloMaterial(), side: haloMaterial(), pend: haloMaterial(), floor: haloMaterial(), track: haloMaterial() };
    },
    [],
  );
  const dotGeo = useMemo(() => new THREE.SphereGeometry(0.006, 8, 6), []);
  const dotMats = useMemo(
    () => ({
      working: new THREE.MeshBasicMaterial({ color: "#ffe2b0", toneMapped: false }),
      waiting: new THREE.MeshBasicMaterial({ color: "#c9a46e", toneMapped: false }),
      done: new THREE.MeshBasicMaterial({ color: "#5d5a54", toneMapped: false }),
    }),
    [],
  );
  // Words in the room: the whiteboard, the phone, the tablet (canvas textures).
  const lowRes = tier === "low" ? 0.6 : 1;
  const words = useMemo(() => {
    const board = new THREE.MeshBasicMaterial({ map: drawBoard(props.board, lowRes), transparent: true, depthWrite: false });
    const phone = new THREE.MeshBasicMaterial({ map: drawPhone(lowRes), color: "#202020" });
    const tablet = new THREE.MeshBasicMaterial({ map: drawTablet(lowRes) });
    return { board, phone, tablet };
  }, [props.board, lowRes]);
  useEffect(
    () => () => {
      Object.values(words).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    },
    [words],
  );
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(dotMats).forEach((m) => m.dispose());
      dotGeo.dispose();
    },
    [mats, dotMats, dotGeo],
  );

  // Warm-up: compile every program while the scene is hidden, then show it
  // and reveal the canvas after the first frame that actually drew it.
  // compile() walks visible objects only, synchronously at the start of
  // compileAsync, so the group is visible for that call alone.
  const firstFrame = useRef(false);
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    let cancelled = false;
    r.visible = true;
    const done = gl.compileAsync(scene, camera);
    r.visible = false;
    done.then(() => {
      if (cancelled) return;
      r.visible = true;
      firstFrame.current = true;
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, invalidate]);

  // v6 perf: the track spots and the floor sheen only on the high tier.
  useEffect(() => {
    setUniform(mats.room, "uRich", tier === "high" ? 1 : 0);
    invalidate();
  }, [tier, mats, invalidate]);

  // Detail textures (premium, high tier): loaded after the reveal.
  const detail = useRef(false);
  const wantDetail = features.premium && tier === "high";
  useEffect(() => {
    if (!wantDetail) {
      setUniform(mats.room, "uDetail", 0);
      invalidate();
      return;
    }
    if (detail.current) {
      setUniform(mats.room, "uDetail", 1);
      invalidate();
      return;
    }
    let live = true;
    const t = window.setTimeout(() => {
      Promise.all([loadDetail(mats.room, "uWood", "/room/oak.webp"), loadDetail(mats.room, "uPlaster", "/room/plaster.webp")]).then(() => {
        detail.current = true;
        if (!live) return;
        setUniform(mats.room, "uDetail", 1);
        invalidate();
      });
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [wantDetail, mats, invalidate]);

  // The entrance: -1 not yet, 0..INTRO_SECONDS running, then done.
  const intro = useRef({ t: features.entrance && !reduced ? -1 : INTRO_SECONDS, from: new THREE.Vector3(), fromTarget: new THREE.Vector3() });

  // Lighting: the hour (or the fixed evening), the lamp, the mood, the egg.
  const palette = useMemo(() => clonePalette(PALETTES.night), []);
  const boardLight = useMemo(() => channels(SPOTS.whiteboard, new THREE.Vector3(0, 0, 1), look), [look]);
  const keyLight = useMemo(() => channels(new THREE.Vector3(KEYBOARD.x, KEYBOARD.y + 0.01, KEYBOARD.z), new THREE.Vector3(0, 1, 0), look), [look]);
  const tint = useMemo(() => new THREE.Color(), []);
  const retint = useMemo(
    () => () => {
      const i = intro.current;
      const fade = i.t >= 0 && i.t < INTRO_SECONDS ? fadeIntro(i.t) : i.t < 0 ? 0.06 : 1;
      const lampK = i.t >= 0 && i.t < INTRO_SECONDS ? lampIntro(i.t) : i.t < 0 ? 0 : 1;
      setUniform(mats.room, "uFade", fade);
      setUniform(mats.room, "uLampK", lampK);
      const glow = (features.mood && lampOn ? 1 : 0) * lampK;
      setUniform(mats.halo, "uOpacity", glow);
      setUniform(mats.cone, "uOpacity", glow);
      setUniform(mats.term, "uOpacity", 0.55 * (0.4 + 0.6 * fade));
      setUniform(mats.side, "uOpacity", 0.55 * lampK);
      const r = props.room;
      setUniform(mats.pend, "uOpacity", (r.pendants ? 0.85 : 0) * lampK);
      setUniform(mats.floor, "uOpacity", (r.floorLamp ? 0.5 : 0) * lampK);
      setUniform(mats.track, "uOpacity", (r.track ? 0.7 : 0) * lampK);
      words.board.color.copy(lightOf(mats.room, boardLight, tint)).multiplyScalar(1.1);
      // v7: the keycaps sit in the room's light at the keyboard, plus the
      // screen's spill (the monitor glow colour, stronger in the dark).
      lightOf(mats.room, keyLight, mats.keys.uniforms.uLight!.value as THREE.Color).multiplyScalar(1.15);
      (mats.keys.uniforms.uSpill!.value as THREE.Color).copy(mats.room.uniforms.uGlow!.value as THREE.Color).multiplyScalar(0.5 * fade);
      words.tablet.color.setScalar(0.55 + 0.35 * fade);
    },
    [mats, features.mood, lampOn, words, boardLight, keyLight, tint, props.room],
  );
  useEffect(() => {
    if (features.daynight) paletteAt(hour, palette);
    else Object.assign(palette, clonePalette(PALETTES.fixed));
    applyLighting(mats.room, palette, {
      lampOn,
      mood: features.mood,
      ember: ember && features.egg,
      night: features.daynight ? nightAt(hour) : 1,
      city: features.city,
    });
    // v9: each light in the visitor's tone (1, 1, 1 at Warm: as designed).
    const tint = {
      desk: tinted(toneTint(tones.desk)),
      floor: tinted(toneTint(tones.floor)),
      pend: tinted(toneTint(tones.pend)),
      track: tinted(toneTint(tones.track)),
      led: tinted(toneTint(tones.led)),
    };
    (mats.room.uniforms.uLamp!.value as THREE.Color).multiply(tint.desk);
    setColor(mats.room, "uTintLamp", tint.desk);
    setColor(mats.room, "uTintPend", tint.pend);
    setColor(mats.room, "uTintFloor", tint.floor);
    setColor(mats.room, "uTintTrack", tint.track);
    setColor(mats.room, "uLedTint", tint.led);
    setColor(mats.room, "uPendC", PRACTICAL.pendant.clone().multiply(tint.pend));
    setColor(mats.room, "uTrackC", PRACTICAL.track.clone().multiply(tint.track));
    setUniform(mats.room, "uGloss", decor.planks && warm ? 1.7 : 1);
    const halo = (ember && features.egg ? HALO_COLORS.ember : HALO_COLORS.warm).clone().multiply(tint.desk);
    setColor(mats.halo, "uColor", halo);
    setColor(mats.cone, "uColor", halo);
    setColor(mats.term, "uColor", new THREE.Color("#e8b878"));
    setColor(mats.side, "uColor", new THREE.Color("#ffc98a"));
    setUniform(mats.room, "uSideOn", features.things ? 1 : 0);
    setUniform(mats.room, "uRoomL", features.roomlight && props.room.light ? 1 : 0);
    // v5: the practical lights; the ambient drops at night, so they carry the room.
    const night = features.daynight ? nightAt(hour) : 1;
    setUniform(mats.room, "uWarm", warm ? 1 : 0);
    setUniform(mats.room, "uAmb", warm ? 1 - 0.55 * night : 1);
    setUniform(mats.room, "uPendOn", props.room.pendants ? 1 : 0);
    setUniform(mats.room, "uFloorOn", props.room.floorLamp ? 1 : 0);
    setUniform(mats.room, "uTrackOn", props.room.track ? 1 : 0);
    setUniform(mats.room, "uLedOn", props.room.led ? 1 : 0);
    setColor(mats.pend, "uColor", new THREE.Color("#ffb060").multiply(tint.pend));
    setColor(mats.floor, "uColor", new THREE.Color(floorRig.haloColor).multiply(tint.floor));
    setColor(mats.track, "uColor", new THREE.Color("#ffd6a0").multiply(tint.track));
    // v8: the standing lamp's light follows its kind (place, shape, colour).
    setPracticalRig(mats.room, {
      pendants: PENDANTS,
      floor: floorRig.bulb,
      track: TRACK_SPOTS,
      floorDown: floorRig.down,
      floorColor: new THREE.Color(floorRig.color).multiplyScalar(floorRig.power).multiply(tint.floor),
    });
    retint();
    gl.setClearColor(palette.clear);
    invalidate();
  }, [features.daynight, features.mood, features.egg, features.city, features.things, features.roomlight, props.room.light, props.room.pendants, props.room.floorLamp, props.room.track, props.room.led, warm, hour, lampOn, ember, mats, palette, gl, invalidate, retint, floorRig, tones, decor.planks]);

  // Camera: flights between poses. `from` is wherever the camera is when
  // the view changes, so a reversal mid-flight never jumps.
  const fly = useRef({
    t: 1,
    dur: FLY_SECONDS,
    view,
    fromPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    target: new THREE.Vector3().copy(WIDE.target),
    arrived: view,
  });
  const tour = useRef({ p: 0, goal: 0, end: false });
  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    const f = fly.current;
    if (f.view === view) return;
    f.view = view;
    f.fromPos.copy(camera.position);
    f.fromTarget.copy(f.target);
    f.t = reduced ? 1 : 0; // reduced motion: an instant cut
    f.dur = view === "screen" && fullScreen ? PUSH_SECONDS : FLY_SECONDS;
    // Leaving the wide view ends the entrance at once.
    const i = intro.current;
    if (i.t < INTRO_SECONDS) {
      i.t = INTRO_SECONDS;
      retint();
    }
    if (view === "tour") Object.assign(tour.current, { p: 0, goal: 0, end: false });
    invalidate();
  }, [view, reduced, camera, invalidate, fullScreen, retint]);

  // Scroll tour input: wheel and touch move a goal along the path; the
  // camera eases toward it. Reduced motion: each gesture jumps one stop.
  useEffect(() => {
    if (view !== "tour") return;
    let lastStep = 0;
    const push = (dy: number) => {
      const t = tour.current;
      if (reduced) {
        const now = performance.now();
        if (now - lastStep < 350 || Math.abs(dy) < 2) return;
        lastStep = now;
        const stop = Math.round(t.goal * TOUR.stops) + Math.sign(dy);
        t.goal = t.p = THREE.MathUtils.clamp(stop / TOUR.stops, 0, 1);
      } else {
        t.goal = THREE.MathUtils.clamp(t.goal + dy * 0.0005, 0, 1);
      }
      invalidate();
    };
    const onWheel = (e: WheelEvent) => push(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY);
    let ty = 0;
    const onTouchStart = (e: TouchEvent) => {
      ty = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? 0;
      push((ty - y) * 2.5);
      ty = y;
    };
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("touchstart", onTouchStart, { passive: true });
    addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("touchstart", onTouchStart);
      removeEventListener("touchmove", onTouchMove);
    };
  }, [view, reduced, invalidate]);

  // Mouse parallax on the wide view only, eased in the frame loop.
  const par = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      par.current.tx = (e.clientX / innerWidth - 0.5) * 2;
      par.current.ty = (e.clientY / innerHeight - 0.5) * 2;
      invalidate();
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => removeEventListener("pointermove", onMove);
  }, [reduced, invalidate]);

  // Hover: one id lifts in the shader; books slide out, objects rise.
  const hover = useRef(-1);
  const books = useRef<(THREE.Mesh | null)[]>([]);
  const things = useRef<(THREE.Group | null)[]>([]);
  const pull = useRef<Record<number, number> & { moving?: boolean }>({});
  const { onHover } = props;
  // v8: hover. The label sits beside the item's on-screen bounds (measured
  // once, when the hover starts), never on it; the highlight eases in and
  // out (uHoverK, in the frame loop); leaving waits a moment (hysteresis),
  // so the edge of an item, or one that lifts under the pointer, never
  // flickers between hovered and not. A tap shows the label briefly.
  const gate = useMemo(() => new HoverGate(), []);
  useEffect(() => () => gate.cancel(), [gate]);
  const setHover = useMemo(() => {
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const rectOf = (obj: THREE.Object3D) => {
      box.setFromObject(obj);
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        const x = ((v.x + 1) / 2) * size.width;
        const y = ((1 - v.y) / 2) * size.height;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      const r = gl.domElement.getBoundingClientRect();
      return { left: left + r.left, right: right + r.left, top: top + r.top, bottom: bottom + r.top };
    };
    return (id: number, label: string | null, obj?: THREE.Object3D, touch = false) => {
      gate.cancel();
      if (hover.current === id) return;
      hover.current = id;
      if (id >= 0) setUniform(mats.room, "uHover", id);
      setCursor(gl.domElement, id >= 0 ? "pointer" : "");
      onHover(id >= 0 && label && obj ? { text: label, rect: rectOf(obj) } : null);
      if (touch && id >= 0) gate.tipLater(() => onHover(null), 1600);
      invalidate();
    };
  }, [mats, gl, onHover, invalidate, camera, size, gate]);
  const interactive = features.objects;
  const handlers = (id: number, label: string, onClick: () => void) =>
    interactive
      ? {
          onPointerOver: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHover(id, label, e.eventObject, e.pointerType === "touch");
          },
          onPointerOut: () => gate.later(() => setHover(-1, null), 140),
          // Touch has no hover: the label shows while the finger is down.
          onPointerDown: (e: ThreeEvent<PointerEvent>) => {
            if (e.pointerType === "touch") setHover(id, label, e.eventObject, true);
          },
          onClick: (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            // The label names what a click does; after it, that has changed.
            setHover(-1, null);
            onClick();
          },
        }
      : {};
  useEffect(() => {
    if (!interactive) setHover(-1, null);
  }, [interactive, setHover]);

  // Live studio: slot states from the counts; a slow tick while anyone types.
  const states = useMemo(
    () => (studio && features.studio ? slotStates(studio.counts, FIGURE_SLOTS) : []),
    [studio, features.studio],
  );
  const figures = useRef<(THREE.Group | null)[]>([]);
  // v6 perf: the workers no longer tick the room at 10 fps; their typing
  // bob plays in frames drawn for other reasons (a flight, a hover).
  useEffect(() => {
    invalidate();
  }, [states, invalidate]);

  // The egg: the agents turn round and wave (once per unlock).
  const wave = useRef(-1);
  useEffect(() => {
    if (!ember || !features.egg || reduced) return;
    wave.current = performance.now() / 1000;
    invalidate();
  }, [ember, features.egg, reduced, invalidate]);

  // The phone lights up with the brief a moment after the room settles,
  // for a few seconds, and whenever it is hovered.
  const phone = useRef({ v: 0, until: 0 });
  const phoneIndex = geo.things.findIndex((t) => t.slug === "morning-brief");
  const notify = useMemo(
    () => (delay: number) => {
      const start = window.setTimeout(() => {
        phone.current.until = performance.now() / 1000 + 6;
        invalidate();
        window.setTimeout(invalidate, 6100);
      }, delay);
      return () => clearTimeout(start);
    },
    [invalidate],
  );
  const ready = useRef(false);

  // Test hooks: hold the entrance at a time (screenshots: software GL is
  // too slow to catch its frames by the clock), and where an object is on
  // screen, in CSS px (screenshots, probe).
  const hold = useRef<number | null>(null);
  useEffect(() => {
    (window as unknown as { __roomIntroAt?: unknown }).__roomIntroAt = (t: number | null) => {
      hold.current = t;
      if (t !== null) intro.current.t = t;
      invalidate();
    };
  }, [invalidate]);
  useEffect(() => {
    const at = (v: THREE.Vector3) => {
      const p = v.clone().project(camera);
      return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
    };
    (window as unknown as { __roomPoint?: unknown }).__roomPoint = (name: string) => {
      if (name.startsWith("book")) return at(geo.books[Number(name.slice(4))]!.spine);
      if (name.startsWith("thing:")) {
        const t = geo.things.find((x) => x.slug === name.slice(6));
        return t ? at(t.spot) : null;
      }
      if (name === "monitor") return at(SCREEN.center);
      if (name === "floorLamp") return at(floorRig.spot);
      return at(SPOTS[name as keyof typeof SPOTS]);
    };
  }, [camera, size, geo, floorRig]);

  // v4: the movable things. Eased in the frame loop; reduced motion cuts.
  const blind = useRef<THREE.Mesh>(null);
  const drawer = useRef<THREE.Mesh>(null);
  const chair = useRef<THREE.Group>(null);
  const platter = useRef<THREE.Mesh>(null);
  const moves = useRef<{ blind: number; drawer: number; chair: number; moving?: boolean }>({ blind: 0.06, drawer: 0, chair: 0 });
  const playing = features.music && props.room.playing && !reduced;
  // v6: the LED strip's colour drifts, slowly (a 48 s cycle through warm
  // amber, rose, muted violet). Five redraws a second are plenty for so
  // slow a change; none while zoomed in, on the low tier or with reduced
  // motion (then it holds the warm tone).
  const drift = !!geo.practical && props.room.led && !reduced && tier === "high" && view === "wide";
  const ledT0 = useRef(0);
  useEffect(() => {
    ledT0.current = performance.now();
    if (!drift) ledColor(mats.room, 0);
    invalidate();
  }, [drift, mats, invalidate]);
  // v6 perf: ONE ambient ticker for everything that moves on its own. The
  // record turns at 15 fps while it plays (in the room views only); the
  // LED's drift is so slow (a 90 s cycle) that a redraw a second, in idle
  // time, is enough — and every frame drawn for any other reason picks up
  // its current colour in the frame loop for free. Nothing ticks while the
  // screen fills the view or the tab is hidden.
  const ambientMs = view === "screen" ? 0 : playing ? 66 : drift ? 1000 : 0;
  useEffect(() => {
    if (!ambientMs) return;
    let idle = 0;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (ambientMs >= 1000 && "requestIdleCallback" in window) idle = requestIdleCallback(() => invalidate(), { timeout: 500 });
      else invalidate();
    }, ambientMs);
    return () => {
      clearInterval(id);
      if (idle) cancelIdleCallback(idle);
    };
  }, [ambientMs, invalidate]);
  useEffect(() => {
    invalidate();
  }, [props.room, invalidate]);

  // The whiteboard: draw on it in the board view; Clear repaints it.
  const drawing = useRef<Pen>({ on: false, last: [0, 0] });
  const boardCanvas = words.board.map?.image as HTMLCanvasElement | undefined;
  const { boardClear } = props;
  useEffect(() => {
    if (!boardClear || !boardCanvas) return;
    paintBoard(boardCanvas, props.board);
    refresh(words.board.map);
    invalidate();
  }, [boardClear, boardCanvas, props.board, words, invalidate]);
  const canDraw = features.draw && view === "board" && props.arrived === "board";
  const drawAt = (e: ThreeEvent<PointerEvent>, start: boolean) => {
    if (!canDraw || !e.uv || !boardCanvas) return;
    e.stopPropagation();
    if (start) (e.target as unknown as Element | null)?.setPointerCapture?.(e.pointerId);
    if (!penMove(drawing.current, boardCanvas, [e.uv.x, 1 - e.uv.y], start)) return;
    refresh(words.board.map);
    invalidate();
  };

  // First-visit hints: a soft dot on each thing that can be touched, until
  // it has been found. Shown once the entrance has settled.
  const [settled, setSettled] = useState(false);

  // The browser follows the room's path (a book or object opens its page).
  const browser = useRef<BrowserHandle>(null);
  useEffect(() => {
    browser.current?.go(props.path);
  }, [props.path]);

  const halo = useRef<THREE.Mesh>(null);
  const sideHalo = useRef<THREE.Mesh>(null);
  const bulbHalos = useRef<(THREE.Mesh | null)[]>([]);
  const termHalo = useRef<THREE.Mesh>(null);
  const side = useMemo(() => new THREE.Vector3(), []);
  const { onReady, onArrive, onTourEnd } = props;
  useFrame((state, dt) => {
    const cam = state.camera;
    if (firstFrame.current) {
      firstFrame.current = false;
      requestAnimationFrame(onReady);
      ready.current = true;
      if (intro.current.t < 0) intro.current.t = 0;
      if (phoneIndex >= 0) notify(intro.current.t < INTRO_SECONDS ? 4600 : 1200);
      window.setTimeout(() => setSettled(true), intro.current.t < INTRO_SECONDS ? INTRO_SECONDS * 1000 : 300);
    }
    const f = fly.current;
    const aspect = state.size.width / state.size.height;
    let moving = false;

    const t = tour.current;
    if (f.view === "tour") {
      const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 4);
      t.p += (t.goal - t.p) * k;
      if (Math.abs(t.goal - t.p) > 1e-4) moving = true;
      else t.p = t.goal;
      const end = t.p > 0.97;
      if (end !== t.end) {
        t.end = end;
        onTourEnd(end);
      }
    }
    if (f.view === "wide") widePose(aspect, goalPos, goalTarget);
    else if (f.view === "screen") screenPose(aspect, goalPos, goalTarget, fullScreen);
    else if (f.view === "board") boardPose(aspect, goalPos, goalTarget);
    else tourPose(t.p, aspect, goalPos, goalTarget);

    if (f.t < 1) {
      f.t = Math.min(1, f.t + Math.min(dt, 0.05) / f.dur);
      if (f.dur === PUSH_SECONDS) {
        // The push-in: the view turns to the screen first, then the dolly
        // settles on it, softly at both ends.
        cam.position.lerpVectors(f.fromPos, goalPos, easeQuint(f.t));
        f.target.lerpVectors(f.fromTarget, goalTarget, ease(Math.min(1, f.t * 1.35)));
      } else {
        const k = ease(f.t);
        cam.position.lerpVectors(f.fromPos, goalPos, k);
        f.target.lerpVectors(f.fromTarget, goalTarget, k);
      }
      moving = moving || f.t < 1;
    } else {
      cam.position.copy(goalPos);
      f.target.copy(goalTarget);
    }
    if (f.t >= 1 && f.arrived !== f.view) {
      f.arrived = f.view;
      onArrive(f.view);
    }

    // The entrance: the camera settles from a step back and a little above.
    const i = intro.current;
    if ((hold.current !== null || (i.t >= 0 && i.t < INTRO_SECONDS)) && f.view === "wide") {
      i.t = hold.current ?? Math.min(INTRO_SECONDS, i.t + Math.min(dt, 0.05));
      const k = easeOut(smooth(i.t, 0.2, INTRO_SECONDS));
      i.from.copy(goalPos).sub(goalTarget).multiplyScalar(0.32).add(goalPos);
      i.from.y += 0.35;
      cam.position.lerpVectors(i.from, goalPos, k);
      retint();
      moving = hold.current === null;
    }

    // Parallax on the wide view; it fades in and out with the flights.
    const p = par.current;
    const kp = 1 - Math.exp(-Math.min(dt, 0.1) * 5);
    p.x += (p.tx - p.x) * kp;
    p.y += (p.ty - p.y) * kp;
    const amount = f.view === "wide" ? ease(f.t) : f.arrived === "wide" ? 1 - ease(f.t) : 0;
    if (amount > 0) {
      side.set(1, 0, -1).normalize();
      cam.position.addScaledVector(side, p.x * 0.12 * amount);
      cam.position.y -= p.y * 0.07 * amount;
      if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 1e-3) moving = true;
    }
    cam.lookAt(f.target);

    // Books slide out; project objects rise a little.
    const kb = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    const pl = pull.current;
    for (let i = 0; i < books.current.length; i++) {
      const m = books.current[i];
      if (m) m.position.z = approach(pl, i, hover.current === ID.book + i ? 0.07 : 0, kb, 1e-4);
    }
    for (let i = 0; i < things.current.length; i++) {
      const g = things.current[i];
      if (g) g.position.y = approach(pl, 100 + i, hover.current === ID.thing + geo.things[i]!.index ? 0.02 : 0, kb, 1e-4);
    }
    if (pl.moving) {
      pl.moving = false;
      moving = true;
    }

    // The phone's screen.
    const now = performance.now() / 1000;
    if (phoneIndex >= 0) {
      const ph = phone.current;
      const on = hover.current === ID.thing + geo.things[phoneIndex]!.index || now < ph.until ? 1 : 0;
      const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 6);
      ph.v = Math.abs(on - ph.v) < 0.002 ? on : ph.v + (on - ph.v) * k;
      if (ph.v !== on) moving = true;
      words.phone.color.setScalar(0.1 + 0.85 * ph.v);
    }

    // v4: the blind rolls, the drawer slides, the chair spins, the record turns.
    const r = props.room;
    const km = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 4);
    const mv = moves.current;
    const toward = (k: "blind" | "drawer" | "chair", goal: number, rate = km) => approach(mv, k, goal, rate, 1e-3);
    const b = toward("blind", features.blind && r.blind ? 1 : 0.06);
    if (blind.current) blind.current.scale.y = b;
    setUniform(mats.room, "uBlind", (b - 0.06) / 0.94);
    const dr = toward("drawer", features.drawer && r.drawer ? 1 : 0);
    if (drawer.current) drawer.current.position.z = dr * 0.24;
    const ch = toward("chair", features.chair ? r.spin * Math.PI * 2 : 0, reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 2.2));
    if (chair.current) chair.current.rotation.y = ch;
    if (platter.current && playing) platter.current.rotation.y -= Math.min(dt, 0.1) * 3.5;
    if (mv.moving) {
      mv.moving = false;
      moving = true;
    }

    if (drift) ledColor(mats.room, (performance.now() - ledT0.current) / 90000);

    // v8: the hover highlight eases in and out (no snap).
    const hk = mats.room.uniforms.uHoverK!.value as number;
    const hGoal = hover.current >= 0 ? 1 : 0;
    const hNext = reduced ? hGoal : Math.abs(hGoal - hk) < 0.01 ? hGoal : hk + (hGoal - hk) * (1 - Math.exp(-Math.min(dt, 0.1) * 14));
    setUniform(mats.room, "uHoverK", hNext);
    if (hNext !== hGoal) moving = true;

    // The halos face the camera.
    halo.current?.quaternion.copy(cam.quaternion);
    sideHalo.current?.quaternion.copy(cam.quaternion);
    for (let k = 0; k < bulbHalos.current.length; k++) bulbHalos.current[k]?.quaternion.copy(cam.quaternion);
    termHalo.current?.quaternion.copy(cam.quaternion);

    // Workers: working ones type (a small bob), done ones lean back; after
    // the unlock they turn round and wave, one after another.
    const time = state.clock.elapsedTime;
    const w = wave.current >= 0 ? now - wave.current : -1;
    if (w > 3.4) wave.current = -1;
    else if (w >= 0) moving = true;
    for (let i = 0; i < figures.current.length; i++) {
      const g = figures.current[i];
      if (!g) continue;
      const s = states[i];
      g.scale.setScalar(s ? 1.25 : 0);
      const ph = w - i * 0.12;
      const env = w >= 0 ? smooth(ph, 0, 0.35) * (1 - smooth(ph, 2.2, 2.7)) : 0;
      const bob = s === "working" && !reduced ? Math.abs(Math.sin(time * 9 + i * 1.7)) * 0.002 : 0;
      g.position.y = figureSlot(i).y + bob + env * Math.abs(Math.sin(ph * 6)) * 0.008;
      g.rotation.y = env * 2.7;
      g.rotation.z = env * Math.sin(ph * 10) * 0.12;
      g.rotation.x = s === "done" && env === 0 ? -0.18 : 0;
    }

    if (moving) invalidate();
  });

  const live = view === "screen";
  // Still and the bar stay mounted once seen (their pages keep state); K15
  // mounts only while the camera is at the screen, its miniatures only once
  // it has arrived.
  const mountBrowser = (mode === "still" || mode === "bar") && !props.phone && props.screenSeen;
  const mountK15 = mode === "k15" && live;
  const screenH = Math.round(screenPx / (SCREEN.width / SCREEN.height));
  const legacy = page !== "home" && page !== "about" && page !== "contact" ? projects.find((p) => p.slug === page) : undefined;
  const axa = geo.things.find((t) => t.slug === "axa");
  const axaPick = axa ? handlers(ID.thing + axa.index, projects[axa.index]!.title, () => props.onPickProject("axa")) : {};
  return (
    <group ref={root} visible={false}>
      <mesh geometry={geo.room} material={mats.room} />
      {features.board && (
        <group {...(features.draw && view === "wide" ? handlers(ID.whiteboard, "Draw on the board", () => props.onAct("board")) : {})}>
          <mesh geometry={geo.whiteboard} material={mats.room} />
          <mesh
            position={[WHITEBOARD.x, WHITEBOARD.y, WHITEBOARD.z + 0.0005]}
            material={words.board}
            onPointerDown={(e) => drawAt(e, true)}
            onPointerMove={(e) => drawAt(e, false)}
            onPointerUp={() => penUp(drawing.current)}
            onPointerOver={() => canDraw && setCursor(gl.domElement, "crosshair")}
            onPointerOut={() => {
              penUp(drawing.current);
              if (canDraw) setCursor(gl.domElement, "");
            }}
          >
            <planeGeometry args={[WHITEBOARD.w * 0.96, WHITEBOARD.h * 0.96]} />
          </mesh>
        </group>
      )}

      {/* v4: the movable things. Each one is a switch in the dev panel. */}
      <group ref={chair} position={CHAIR_AT} {...(features.chair ? handlers(ID.chair, "Spin the chair", () => props.onAct("chair")) : {})}>
        <mesh geometry={geo.chair} material={mats.room} />
      </group>
      <mesh
        ref={blind}
        geometry={geo.blind}
        material={mats.room}
        position={[0, BLIND_TOP, 0]}
        scale={[1, 0.06, 1]}
        visible={features.blind}
        {...(features.blind ? handlers(ID.blind, props.room.blind ? "Raise the blind" : "Lower the blind", () => props.onAct("blind")) : {})}
      />
      {features.blind && (
        <mesh
          position={[LEFT + 0.07, WINDOW.y, WINDOW.z]}
          rotation={[0, Math.PI / 2, 0]}
          material={HIT}
          {...handlers(ID.blind, props.room.blind ? "Raise the blind" : "Lower the blind", () => props.onAct("blind"))}
        >
          <planeGeometry args={[WINDOW.w, WINDOW.h]} />
        </mesh>
      )}
      <mesh
        ref={drawer}
        geometry={geo.drawer}
        material={mats.room}
        visible={features.drawer}
        {...(features.drawer ? handlers(ID.drawer, props.room.drawer ? "Close the drawer" : "Open the drawer", () => props.onAct("drawer")) : {})}
      />
      <mesh
        geometry={geo.lightSwitch}
        material={mats.room}
        visible={features.roomlight}
        {...(features.roomlight ? handlers(ID.lightSwitch, props.room.light ? "Room light off" : "Room light on", () => props.onAct("switch")) : {})}
      />
      <group visible={features.music} {...(features.music ? handlers(ID.record, props.room.playing ? "Stop the record" : "Play a record", () => props.onAct("record")) : {})}>
        <mesh geometry={geo.record} material={mats.room} />
        <mesh ref={platter} geometry={geo.platter} material={mats.room} position={RECORD_AT} />
      </group>
      {geo.practical && (
        <>
          <mesh geometry={geo.practical.pendants} material={mats.room} {...handlers(ID.pendants, props.room.pendants ? "Pendants off" : "Pendants on", () => props.onAct("pendants"))} />
          <mesh geometry={geo.practical.floorLamp} material={mats.room} {...handlers(ID.floorLamp, props.room.floorLamp ? "Floor lamp off" : "Floor lamp on", () => props.onAct("floorlamp"))} />
          <mesh geometry={geo.practical.track} material={mats.room} {...handlers(ID.track, props.room.track ? "Spots off" : "Spots on", () => props.onAct("track"))} />
          {/* The strip is a hairline: an unseen band over it takes the click. */}
          <mesh
            position={[(LED.x0 + LED.x1) / 2, LED.y + 0.05, LED.z + 0.01]}
            material={HIT}
            {...handlers(ID.led, props.room.led ? "LED strip off" : "LED strip on", () => props.onAct("led"))}
          >
            <planeGeometry args={[LED.x1 - LED.x0, 0.11]} />
          </mesh>
          {/* Bloom without post: a soft additive disc on every bulb. */}
          {PENDANTS.map((p, i) => (
            <mesh key={`p${i}`} ref={(m) => void (bulbHalos.current[i] = m)} position={p} material={mats.pend} raycast={() => null}>
              <planeGeometry args={[0.36, 0.36]} />
            </mesh>
          ))}
          <mesh ref={(m) => void (bulbHalos.current[3] = m)} position={[floorRig.bulb.x + 0.04, floorRig.bulb.y + 0.02, floorRig.bulb.z + 0.06]} material={mats.floor} raycast={() => null}>
            <planeGeometry args={[floorRig.halo, floorRig.halo]} />
          </mesh>
          {TRACK_SPOTS.map((t, i) => (
            <mesh
              key={`t${i}`}
              ref={(m) => void (bulbHalos.current[4 + i] = m)}
              position={t.at.clone().addScaledVector(t.aim.clone().sub(t.at).normalize(), 0.1)}
              material={mats.track}
              raycast={() => null}
            >
              <planeGeometry args={[0.12, 0.12]} />
            </mesh>
          ))}
        </>
      )}
      {features.things && (
        <mesh ref={sideHalo} position={[SIDE_LIGHT.x, SIDE_LIGHT.y - 0.03, SIDE_LIGHT.z + 0.03]} material={mats.side} raycast={() => null}>
          <planeGeometry args={[0.28, 0.28]} />
        </mesh>
      )}
      {features.hints &&
        settled &&
        view === "wide" &&
        props.arrived === "wide" &&
        HINTS.filter(([k]) => !props.found.has(k) && hintOn(k, features)).map(([k, spot]) => [k, k === "floorlamp" ? floorRig.spot : spot] as const).map(([k, at]) => (
          <Html key={k} position={at} center zIndexRange={[4, 0]} pointerEvents="none" wrapperClass="room-dot-wrap">
            <span className="room-dot" aria-hidden="true" />
          </Html>
        ))}
      <mesh
        geometry={geo.monitor}
        material={mats.room}
        onClick={(e) => {
          e.stopPropagation();
          setHover(-1, null);
          props.onPickScreen();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (view !== "screen") setHover(ID.monitor, "Look at the screen");
        }}
        onPointerOut={() => setHover(-1, null)}
      />
      <mesh geometry={geo.lamp} material={mats.room} {...handlers(ID.lamp, lampOn ? "Lamp off" : "Lamp on", props.onToggleLamp)} />
      <mesh geometry={geo.poster} material={mats.room} {...handlers(ID.poster, "About", () => props.onPanel("about"))} />
      <mesh geometry={geo.notepad} material={mats.room} {...handlers(ID.notepad, "Contact", () => props.onPanel("contact"))} />
      {(features.books || !features.things) &&
        geo.books.map((b, i) => (
          <mesh
            key={i}
            ref={(m) => {
              books.current[i] = m;
            }}
            geometry={b.geometry}
            material={mats.room}
            {...handlers(ID.book + i, projects[i]!.title, () => props.onPickProject(projects[i]!.slug))}
          />
        ))}
      {geo.things.map((t, i) => (
        <group
          key={t.slug}
          ref={(g) => {
            things.current[i] = g;
          }}
          {...handlers(ID.thing + t.index, projects[t.index]!.title, () => props.onPickProject(t.slug))}
        >
          <mesh geometry={t.geometry} material={mats.room} />
          {t.screen && (
            <mesh position={t.screen.center} rotation={t.screen.rot} material={t.slug === "morning-brief" ? words.phone : words.tablet}>
              <planeGeometry args={[t.screen.w, t.screen.h]} />
            </mesh>
          )}
          {t.glow && (
            <mesh ref={termHalo} position={t.glow} material={mats.term} raycast={() => null}>
              <planeGeometry args={[0.22, 0.22]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Mood: the lamp's fake glow — a halo round the tiered shade and a
          soft pool on the desk (v7: the globe has no downward cone).
          Additive, depth-tested, no post. */}
      <mesh ref={halo} position={LAMP_BULB} material={mats.halo} raycast={() => null}>
        <planeGeometry args={[0.7, 0.7]} />
      </mesh>
      <mesh position={[LAMP_BULB.x, 0.754, LAMP_BULB.z + 0.04]} rotation={[-Math.PI / 2, 0, 0]} material={mats.halo} raycast={() => null}>
        <planeGeometry args={[0.8, 0.8]} />
      </mesh>

      <DeskKeyboard material={mats.keys} active={view === "screen"} sound={props.keySound} reduced={reduced} />

      {/* Live studio: one worker per slot, scaled to 0 when unused (so all
          stay "visible" to the warm-up compile). With project objects on,
          they are AXA's agents: clicking one opens AXA. */}
      {Array.from({ length: FIGURE_SLOTS }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            figures.current[i] = g;
          }}
          position={figureSlot(i)}
          scale={0}
          {...axaPick}
        >
          <mesh geometry={geo.figure} material={mats.room} />
          <mesh geometry={dotGeo} position={[0.018, 0.045, -0.02]} material={dotMats[states[i] ?? "done"]} />
        </group>
      ))}

      <Html
        transform
        position={[SCREEN.center.x, SCREEN.center.y, SCREEN.center.z + 0.0015]}
        distanceFactor={(SCREEN.width * 400) / screenPx}
        zIndexRange={[5, 0]}
        pointerEvents={live ? "auto" : "none"}
      >
        <div
          className="room-screen"
          data-compact={screenPx < 900 ? "" : undefined}
          data-site={live && mode === "site" ? "" : undefined}
          data-browser={mode === "still" || mode === "bar" ? "" : undefined}
          data-k15={mode === "k15" ? "" : undefined}
          style={{ width: screenPx, height: screenH }}
          // Clicks on the screen's page stay there: bubbling on, the canvas
          // would raycast the monitor behind and zoom straight back in.
          onPointerDown={stop}
          onPointerUp={stop}
          onClick={stop}
          inert={!live}
          aria-hidden={!live}
        >
          {mountK15 && (
            <ScreenK15
              ref={browser}
              start={props.path}
              projects={projects}
              live={props.arrived === "screen"}
              onExpand={props.phone ? props.onExpand : undefined}
              sound={props.soundUi}
              onEscape={props.onEscape}
              onStandUp={props.onStandUp}
            />
          )}
          {mountBrowser && mode === "bar" && (
            <ScreenBar
              ref={browser}
              start={props.path === NEW_TAB ? "/" : props.path}
              onPath={props.onPath}
              onEscape={props.onEscape}
              onStandUp={props.onStandUp}
            />
          )}
          {mountBrowser && mode === "still" && (
            <ScreenBrowser
              ref={browser}
              start={props.path}
              projects={projects}
              live={props.arrived === "screen"}
              onPath={props.onPath}
              onEscape={props.onEscape}
              onStandUp={props.onStandUp}
            />
          )}
          {!live && features.living ? (
            <div className="room-screen-over">
              <AxaDemo />
            </div>
          ) : mountBrowser || mountK15 ? null : mode !== "legacy" && mode !== "site" ? (
            <div className="room-screen-over rb-poster">
              <span>N2S</span>
              <small>{props.path === "/" || props.path === NEW_TAB ? "" : props.path}</small>
            </div>
          ) : mode === "site" ? (
            <ScreenSite
              projects={projects}
              page={page}
              go={props.onGo}
              about={props.about}
              line={props.board.line}
              focusKey={props.focusKey}
              still={props.arrived === "screen"}
            />
          ) : legacy ? (
            <div className="room-detail">
              <button type="button" className="room-screen-back" onClick={() => props.onGo("home")}>
                ← All projects
              </button>
              <h2 className="room-detail-title">{legacy.title}</h2>
              <p className="room-detail-summary">{legacy.summary}</p>
              {/* A plain link: drei's Html is a separate React root, outside the router. */}
              <a className="room-detail-open" href={`/motion/${legacy.slug}`}>
                Open the project →
              </a>
            </div>
          ) : (
            <>
              <p className="room-screen-head">
                <span>Projects</span>
                <span>{projects.length} records</span>
              </p>
              <ol className="room-screen-list">
                {projects.map((p, i) => (
                  <li key={p.slug}>
                    <a href={`/motion/${p.slug}`}>
                      <span className="room-screen-num">{String(i + 1).padStart(2, "0")}</span>
                      <span className="room-screen-title">{p.title}</span>
                      <span className="room-screen-summary">{p.summary}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </Html>
    </group>
  );
}

export default function RoomScene(props: Props) {
  return (
    <Canvas
      frameloop="demand"
      // v6: 1.5 at most on desktop, 1 on phones and the low tier.
      dpr={props.tier === "low" || props.phone ? 1 : [1, 1.5]}
      camera={{ fov: FOV, near: 0.03, far: 30, position: WIDE.pos.toArray() }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <RoomLoader {...props} />
    </Canvas>
  );
}
