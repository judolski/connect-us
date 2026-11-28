import type { NextConfig } from "next";

let withBundleAnalyzer = (config: NextConfig) => config;
try {
  withBundleAnalyzer = require("@next/bundle-analyzer")({
    enabled: process.env.ANALYZE === "true",
  });
} catch (error) {
  console.warn("@next/bundle-analyzer not installed, skipping...");
}

const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  // Include our custom push notification handler in the service worker
  customWorkerDir: "worker",
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  
  // Image optimization
  images: {
    formats: ["image/webp", "image/avif"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 7, // 1 week
  },

  // Performance optimizations
  compress: true,
  generateEtags: true,
  
  // Experimental features for better performance
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns"],
  },

  // Headers for caching
  async headers() {
    return [
      {
        source: "/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },

  // Redirect old routes if needed
  async redirects() {
    return [];
  },

  // Rewrites for clean URLs
  async rewrites() {
    return [];
  },
};

module.exports = withBundleAnalyzer(withPWA(nextConfig));
