import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Market Watch is its own app (React + Vite client, NestJS server) running beside this one: see scripts/serve.mjs.
  // Pages, API and WebSocket all go through this rewrite, so everything lives on one address.
  rewrites: async () => [
    { source: "/market-watch", destination: "http://127.0.0.1:4100/" },
    { source: "/market-watch/:path*", destination: "http://127.0.0.1:4100/:path*" },
  ],
  partialPrefetching: true,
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
