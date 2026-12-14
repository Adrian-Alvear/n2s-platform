"use client";

import dynamic from "next/dynamic";
import { WorldShell } from "../_kit/shell";

/** The scene is its own chunk: nothing 3D loads until this page mounts. */
const Scene = dynamic(() => import("./scene"), { ssr: false });

export function DeskWorld() {
  return <WorldShell name="Night Studio Desk" Scene={Scene} accent="#e7a35a" panel="phone" room />;
}
