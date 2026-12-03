/** @type {import('next').NextConfig} */
const nextConfig = {
  // Application avec serveur (API dans app/api + base PostgreSQL) : déployée sur Vercel.
  images: { unoptimized: true },
  // Masque le bouton « N » de Next.js en bas à gauche pendant le développement.
  devIndicators: false,
};

export default nextConfig;
