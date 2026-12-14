import type { Metadata } from "next";
import { MonolithWorld } from "./client";

/** World mode demo C: Monolith Field. Lab only, never indexed. */
export const metadata: Metadata = { title: "Monolith Field · Worlds", robots: { index: false, follow: false } };

export default function MonolithsPage() {
  return <MonolithWorld />;
}
