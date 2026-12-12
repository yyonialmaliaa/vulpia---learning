import type { NextConfig } from "next";

const ROLE_SEGMENTS = ["admin", "guru", "siswa", "kurikulum", "kepala-sekolah"];

const nextConfig: NextConfig = {
  experimental: {
    // Batas unggah sekolah maksimal 20 MB, ditambah ruang untuk data form
    serverActions: { bodySizeLimit: "25mb" },
    proxyClientMaxBodySize: "25mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return ROLE_SEGMENTS.map((segment) => ({
      source: `/${segment}`,
      destination: `/${segment}/dashboard`,
      permanent: false,
    }));
  },
};

export default nextConfig;
