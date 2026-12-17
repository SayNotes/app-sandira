import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const cspHeader = [
  "default-src 'self'",
  isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  // Hanya pemutar video demo (YouTube mode privasi) yang boleh tampil di dalam halaman.
  "frame-src https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // Paket workspace mengekspor TypeScript mentah, jadi ikut ditranspilasi Next.js.
  transpilePackages: [
    "@sandira/shared",
    "@sandira/engine",
    "@sandira/db",
    "@sandira/seed-data",
  ],
  serverExternalPackages: [
    "@electric-sql/pglite",
    "postgres",
    "exceljs",
    "@react-pdf/renderer",
    "bcryptjs",
  ],
  // Video latar di public/videos hanya disajikan CDN. Pembacaan berkas dinamis di lib/storage.ts membuat
  // Next menelusuri seluruh proyek, jadi video dikecualikan agar tidak ikut masuk paket fungsi server.
  outputFileTracingExcludes: {
    "/*": ["public/videos/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
  },
  async headers() {
    return [
      {
        // Bawaan Next untuk /public adalah max-age=0: foto & video dicek ulang di setiap kunjungan.
        // Sehari saja (bukan immutable) karena nama berkasnya tetap saat isinya diganti.
        source: "/:dir(images|videos|brand)/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
