import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'FläktGroup · Jour 1 → Dernier jour',
  description: "Cycle de vie des collaborateurs, de la demande RH à la fermeture du compte (Nuit de l'Info 2026).",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
