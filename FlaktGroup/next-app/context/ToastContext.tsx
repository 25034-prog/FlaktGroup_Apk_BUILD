'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type TypeToast = 'succes' | 'erreur' | 'info' | 'alerte';

interface Toast {
  id: number;
  message: string;
  type: TypeToast;
}

interface ToastCtx {
  afficher: (message: string, type?: TypeToast) => void;
}

const Ctx = createContext<ToastCtx | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const afficher = useCallback((message: string, type: TypeToast = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'erreur' ? 6000 : 4000);
  }, []);

  return (
    <Ctx.Provider value={{ afficher }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast doit être utilisé dans <ToastProvider>');
  return c;
}
