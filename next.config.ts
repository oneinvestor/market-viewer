import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Live-data dashboard: disable component caching so API routes can be
  // dynamic (force-dynamic). See /api/quotes, /api/candles, /api/config.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
