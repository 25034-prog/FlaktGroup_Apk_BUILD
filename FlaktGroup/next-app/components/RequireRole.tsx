'use client';

// Protection des pages : il faut être connecté, avec le bon type de compte.
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import type { Compte } from '@/lib/auth';
import type { Role } from '@/lib/types';
import { Chargement } from './Etats';

/** Pages réservées à RH, IT et Manager. Un employé est renvoyé vers son espace. */
export function RequireRole({ children }: { children: (role: Role) => ReactNode }) {
  const { utilisateur, pret } = useAuth();
  const router = useRouter();
  const role = utilisateur && utilisateur.role !== 'EMPLOYE' ? utilisateur.role : null;

  useEffect(() => {
    if (!pret) return;
    if (!utilisateur) router.replace('/');
    else if (utilisateur.role === 'EMPLOYE') router.replace('/espace');
  }, [pret, utilisateur, router]);

  if (!pret || !role) return <Chargement />;
  return <>{children(role)}</>;
}

/** Page réservée aux employés (leur espace personnel). */
export function RequireEmploye({ children }: { children: (compte: Compte) => ReactNode }) {
  const { utilisateur, pret } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!pret) return;
    if (!utilisateur) router.replace('/');
    else if (utilisateur.role !== 'EMPLOYE') router.replace('/dossiers');
  }, [pret, utilisateur, router]);

  if (!pret || !utilisateur || utilisateur.role !== 'EMPLOYE') return <Chargement />;
  return <>{children(utilisateur)}</>;
}
