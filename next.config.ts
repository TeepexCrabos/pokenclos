import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Pas de "output: 'export'" — on garde le SSR pour l'optimisation Vercel automatique
  // Les sprites PokéAPI sont chargés via <img> standard (pas next/image), donc pas besoin de remotePatterns
};

export default nextConfig;
