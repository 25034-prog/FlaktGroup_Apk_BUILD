/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permet `npm run build` → dossier out/ statique, copiable dans wamp64\www.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  // Pour servir l'export depuis un sous-dossier WAMP, ex. NEXT_PUBLIC_BASE_PATH=/abou/FlaktGroup/next-app/out
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  // Masque le bouton « N » de Next.js en bas à gauche pendant le développement.
  devIndicators: false,
};

export default nextConfig;
