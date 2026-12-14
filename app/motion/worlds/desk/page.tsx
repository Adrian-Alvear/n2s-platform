import type { Metadata } from "next";
import { DeskWorld } from "./client";

/** World mode demo D: Night Studio Desk. Lab only, never indexed. */
export const metadata: Metadata = { title: "Night Studio Desk · Worlds", robots: { index: false, follow: false } };

export default function DeskPage() {
  return <DeskWorld />;
}
