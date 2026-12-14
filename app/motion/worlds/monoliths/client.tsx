"use client";

import dynamic from "next/dynamic";
import { WorldShell } from "../_kit/shell";

/** The scene is its own chunk: nothing 3D loads until this page mounts. */
const Scene = dynamic(() => import("./scene"), { ssr: false });

export function MonolithWorld() {
  return <WorldShell name="Monolith Field" Scene={Scene} accent="#c9a46e" />;
}
