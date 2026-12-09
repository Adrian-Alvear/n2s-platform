import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** The Lab became Work (docs/tasks/polish-v2.md). Old links keep working. */
  async redirects() {
    return [
      { source: "/lab", destination: "/work", permanent: true },
      { source: "/lab/:slug", destination: "/work/:slug", permanent: true },
    ];
  },
};

export default nextConfig;

// Cloudflare bindings during `next dev`.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
