// apps/web-admin/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ─── Transpilación de paquetes del monorepo ──────────────────────────
  transpilePackages: ["@delivery/ui", "@delivery/db"],

  // ─── Configuración de imágenes ───────────────────────────────────────
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },

  // ─── Cabeceras de seguridad ──────────────────────────────────────────
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options",         value: "DENY" },
          { key: "X-Content-Type-Options",   value: "nosniff" },
          { key: "Referrer-Policy",          value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy",       value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },

  // ─── Variables de entorno públicas ───────────────────────────────────
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.npm_package_version ?? "0.0.0",
  },
};

export default nextConfig;
