import type { NextConfig } from "next";

const storageEndpoint = process.env.NEON_STORAGE_ENDPOINT;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Product, custom cake and review photos are signed URLs from our storage bucket
    remotePatterns: storageEndpoint
      ? ["/image/products/**", "/image/custom-cakes/**", "/image/reviews/**"].map((pathname) => ({
          protocol: "https" as const,
          hostname: new URL(storageEndpoint).hostname,
          port: "",
          pathname,
        }))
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
