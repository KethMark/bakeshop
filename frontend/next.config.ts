import type { NextConfig } from "next";

const storageEndpoint = process.env.NEON_STORAGE_ENDPOINT;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
images: {
  remotePatterns: [
    {
      protocol: "https",
      hostname: "images.unsplash.com",
      pathname: "/**",
    },
    ...(storageEndpoint
      ? [
          {
            protocol: "https" as const,
            hostname: new URL(storageEndpoint).hostname,
            port: "",
            pathname: "/image/products/**",
          },
        ]
      : []),
  ],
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
