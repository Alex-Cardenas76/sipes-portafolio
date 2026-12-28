import type { NextConfig } from "next";
import { REDIRECCIONES } from "./src/lib/navigation/redirecciones";

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "connect-src 'self'",
  // La vista previa de la proforma muestra el PDF generado en el navegador dentro de un recuadro (blob:).
  "frame-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  // Fija la raíz del proyecto: sin esto, Next puede tomar un package-lock.json
  // de una carpeta superior y el build cambia según la máquina.
  turbopack: { root: process.cwd() },
  experimental: {
    // Las acciones del servidor reciben archivos (documentos fuente hasta 20 MB, imágenes de
    // diseño hasta 10 MB). El límite por defecto es 1 MB y rechazaría la subida.
    serverActions: { bodySizeLimit: "25mb" },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  async redirects() {
    return REDIRECCIONES.map((redireccion) => ({ ...redireccion, permanent: false }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;