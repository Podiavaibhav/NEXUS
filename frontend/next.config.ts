import type { NextConfig } from "next";

const backendUrl = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // The Django API uses trailing slashes. Keep them intact when Next proxies /api/*
  // so POST requests are not redirected (a redirect would drop the request body).
  skipTrailingSlashRedirect: true,
  devIndicators: false,
  // A dev server opened on 127.0.0.1 must still load its client chunks (cookies are host-only).
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        // Next trims the trailing slash from proxied paths; add it back for Django.
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*/`,
      },
      {
        source: "/health/:path*",
        destination: `${backendUrl}/health/:path*/`,
      },
      {
        source: "/media/:path*",
        destination: `${backendUrl}/media/:path*`,
      },
    ];
  },
};

export default nextConfig;
