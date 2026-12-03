'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { DossiersProvider } from '@/context/DossiersContext';
import { ToastProvider } from '@/context/ToastContext';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <DossiersProvider>{children}</DossiersProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
