import type { NextConfig } from "next";

const storageEndpoint = process.env.NEON_STORAGE_ENDPOINT;

// The backend's own address, e.g. https://backend-three-tau-16.vercel.app.
// When set, the shop's /api and /post-login are passed through to it, so the
// browser sees one site and keeps the sign-in cookie. Without this, browsers
// block cookies from the backend's separate .vercel.app address. Point
// NEXT_PUBLIC_API_ORIGIN at the shop's own address to use it.
const backendOrigin = process.env.BACKEND_ORIGIN?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Product, custom cake and review photos are signed URLs from our storage bucket
    remotePatterns: storageEndpoint
      ? ["/image/products/**", "/image/custom-cakes/**", "/image/reviews/**", "/image/concerns/**"].map((pathname) => ({
          protocol: "https" as const,
          hostname: new URL(storageEndpoint).hostname,
          port: "",
          pathname,
        }))
      : [],
  },
  async rewrites() {
    if (!backendOrigin) return [];
    return [
      { source: "/api/:path*", destination: `${backendOrigin}/api/:path*` },
      { source: "/post-login", destination: `${backendOrigin}/post-login` },
    ];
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
