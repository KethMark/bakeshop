import type { NextConfig } from "next";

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
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // No other website can show the shop inside a frame
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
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
