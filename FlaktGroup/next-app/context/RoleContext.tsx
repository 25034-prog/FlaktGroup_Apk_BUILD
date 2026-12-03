'use client';

// Rôle courant : pas d'authentification réelle, le choix est mémorisé
// dans le navigateur et envoyé à l'API à chaque action.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { parseRole } from '@/lib/normalisation';
import type { Role } from '@/lib/types';

const CLE = 'role_courant';

interface RoleCtx {
  role: Role | null;
  /** false tant que le rôle mémorisé n'a pas été relu (évite un flash d'écran). */
  pret: boolean;
  choisir: (r: Role) => void;
  quitter: () => void;
}

const Ctx = createContext<RoleCtx | null>(null);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    try {
      setRole(parseRole(window.localStorage.getItem(CLE)));
    } catch {
      /* stockage indisponible */
    }
    setPret(true);
  }, []);

  const choisir = useCallback((r: Role) => {
    setRole(r);
    try {
      window.localStorage.setItem(CLE, r);
    } catch {
      /* ignore */
    }
  }, []);

  const quitter = useCallback(() => {
    setRole(null);
    try {
      window.localStorage.removeItem(CLE);
    } catch {
      /* ignore */
    }
  }, []);

  return <Ctx.Provider value={{ role, pret, choisir, quitter }}>{children}</Ctx.Provider>;
}

export function useRole() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useRole doit être utilisé dans <RoleProvider>');
  return c;
}
