'use client';

// Utilisateur connecté (RH, IT, Manager ou Employé) + gestion de son compte.
// Les opérations passent par authService : base de données (par défaut) ou navigateur (mode démo).
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Compte } from '@/lib/auth';
import { authService } from '@/lib/authService';

interface AuthCtx {
  utilisateur: Compte | null;
  /** false tant que la session mémorisée n'a pas été relue. */
  pret: boolean;
  /** Renvoie null si la connexion réussit, sinon un message d'erreur. */
  connexion: (email: string, motDePasse: string) => Promise<string | null>;
  deconnexion: () => void;
  /** Renvoie null si le changement a réussi, sinon un message d'erreur. */
  changerEmail: (motDePasse: string, nouvelEmail: string) => Promise<string | null>;
  changerMotDePasse: (actuel: string, nouveau: string) => Promise<string | null>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [utilisateur, setUtilisateur] = useState<Compte | null>(null);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    let actif = true;
    authService
      .restaurer()
      .then((c) => {
        if (actif) setUtilisateur(c);
      })
      .catch(() => undefined)
      .finally(() => {
        if (actif) setPret(true);
      });
    return () => {
      actif = false;
    };
  }, []);

  const connexion = useCallback(async (email: string, motDePasse: string) => {
    if (!email.trim() || !motDePasse) return 'Saisissez votre adresse e-mail et votre mot de passe.';
    const r = await authService.connexion(email, motDePasse);
    if (r.compte) setUtilisateur(r.compte);
    return r.erreur;
  }, []);

  const deconnexion = useCallback(() => {
    authService.deconnexion();
    setUtilisateur(null);
  }, []);

  const changerEmail = useCallback(
    async (motDePasse: string, nouvelEmail: string) => {
      if (!utilisateur) return 'Vous n’êtes pas connecté.';
      const r = await authService.changerEmail(utilisateur, motDePasse, nouvelEmail);
      if (r.compte) setUtilisateur(r.compte);
      return r.erreur;
    },
    [utilisateur],
  );

  const changerMotDePasse = useCallback(
    async (actuel: string, nouveau: string) => {
      if (!utilisateur) return 'Vous n’êtes pas connecté.';
      const r = await authService.changerMotDePasse(utilisateur, actuel, nouveau);
      if (r.compte) setUtilisateur(r.compte);
      return r.erreur;
    },
    [utilisateur],
  );

  return (
    <Ctx.Provider value={{ utilisateur, pret, connexion, deconnexion, changerEmail, changerMotDePasse }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return c;
}
