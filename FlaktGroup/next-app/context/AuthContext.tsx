'use client';

// Utilisateur connecté (RH, IT, Manager ou Employé) + gestion de son compte.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  changerEmail as changerEmailCompte,
  changerMotDePasse as changerMotDePasseCompte,
  chargerComptes,
  ecrireSession,
  lireSession,
  verifier,
  type Compte,
} from '@/lib/auth';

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
    (async () => {
      const comptes = await chargerComptes(); // crée les comptes RH / IT / Manager au premier lancement
      const session = lireSession();
      const c = session ? (comptes.find((x) => x.email === session) ?? null) : null;
      if (session && !c) ecrireSession(null);
      if (actif) {
        setUtilisateur(c);
        setPret(true);
      }
    })();
    return () => {
      actif = false;
    };
  }, []);

  const connexion = useCallback(async (email: string, motDePasse: string) => {
    if (!email.trim() || !motDePasse) return 'Saisissez votre adresse e-mail et votre mot de passe.';
    const c = await verifier(email, motDePasse);
    if (!c) return 'Adresse e-mail ou mot de passe incorrect.';
    ecrireSession(c.email);
    setUtilisateur(c);
    return null;
  }, []);

  const deconnexion = useCallback(() => {
    ecrireSession(null);
    setUtilisateur(null);
  }, []);

  const changerEmail = useCallback(
    async (motDePasse: string, nouvelEmail: string) => {
      if (!utilisateur) return 'Vous n’êtes pas connecté.';
      const r = await changerEmailCompte(utilisateur.email, motDePasse, nouvelEmail);
      if (r.erreur !== null) return r.erreur;
      ecrireSession(r.compte.email);
      setUtilisateur(r.compte);
      return null;
    },
    [utilisateur],
  );

  const changerMotDePasse = useCallback(
    async (actuel: string, nouveau: string) => {
      if (!utilisateur) return 'Vous n’êtes pas connecté.';
      const r = await changerMotDePasseCompte(utilisateur.email, actuel, nouveau);
      if (r.erreur !== null) return r.erreur;
      setUtilisateur(r.compte);
      return null;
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
