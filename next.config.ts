import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** The Lab became Work (docs/tasks/polish-v2.md). Old case-study links keep
   *  working; /lab itself is now a noindex motion test bench. */
  async redirects() {
    return [
      { source: "/lab/:slug", destination: "/work/:slug", permanent: true },
    ];
  },
};

export default nextConfig;

// Cloudflare bindings during `next dev`.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
