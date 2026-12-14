import type { Metadata } from "next";
import { TunnelWorld } from "./client";

/** World mode demo E: Light Tunnel. Lab only, never indexed. */
export const metadata: Metadata = { title: "Light Tunnel · Worlds", robots: { index: false, follow: false } };

export default function TunnelPage() {
  return <TunnelWorld />;
}
