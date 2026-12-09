import type { NextConfig } from "next";

const storageEndpoint = process.env.NEON_STORAGE_ENDPOINT;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Product photos are signed URLs from our storage bucket
    remotePatterns: storageEndpoint
      ? [
          {
            protocol: "https",
            hostname: new URL(storageEndpoint).hostname,
            port: "",
            pathname: "/image/products/**",
          },
        ]
      : [],
  },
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
