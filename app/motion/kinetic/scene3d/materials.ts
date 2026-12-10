import * as THREE from "three";

/**
 * Every material the 3D intros use, in one place and by part name, so a
 * Blender GLB could later map its own materials onto the same roles. Lambert
 * and Basic only (cheap to compile; no environment map, no PMREM).
 */
export const MAT = {
  body: new THREE.MeshLambertMaterial({ color: "#2a2a2c" }),
  bodyLight: new THREE.MeshLambertMaterial({ color: "#5d5b58" }),
  accent: new THREE.MeshLambertMaterial({ color: "#c8bfb3" }),
  wood: new THREE.MeshLambertMaterial({ color: "#6b5440" }),
  road: new THREE.MeshLambertMaterial({ color: "#1d1d1f" }),
  paint: new THREE.MeshLambertMaterial({ color: "#d9653b" }),
  glass: new THREE.MeshLambertMaterial({ color: "#7fa3b8" }),
  tyre: new THREE.MeshLambertMaterial({ color: "#111" }),
  off: new THREE.MeshBasicMaterial({ color: "#050505" }),
  glow: new THREE.MeshBasicMaterial({ color: "#9fe8ff", toneMapped: false }),
  beam: new THREE.MeshBasicMaterial({
    color: "#7fdcff",
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  shadow: new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.35, depthWrite: false }),
  line: new THREE.MeshBasicMaterial({ color: "#efe9e1", toneMapped: false }),
};

/** The screen: unlit so the screenshot reads true; one per scene. */
export const screenMaterial = () =>
  new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 });
