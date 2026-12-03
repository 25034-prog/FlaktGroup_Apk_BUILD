'use client';

// Tableau de bord : indicateurs, recherche, filtres et tableau des dossiers.
import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';
import { DossiersTable } from '@/components/DossiersTable';
import { BarreChargement, Chargement, EmptyState, ErrorBanner, ErrorView } from '@/components/Etats';
import { Compteurs, FiltreBar } from '@/components/FiltreBar';
import { Icone } from '@/components/Icone';
import { RequireRole } from '@/components/RequireRole';
import { useDossiers } from '@/context/DossiersContext';
import { ROLE_INFO } from '@/lib/referentiel';
import type { Role } from '@/lib/types';
import { CREATEUR } from '@/lib/workflow';

export default function PageDossiers() {
  return <RequireRole>{(role) => <TableauDeBord role={role} />}</RequireRole>;
}

function TableauDeBord({ role }: { role: Role }) {
  const p = useDossiers();
  const { dejaCharge, charger } = p;

  useEffect(() => {
    if (!dejaCharge) charger();
  }, [dejaCharge, charger]);

  const liste = p.filtrer(role);
  const rienATraiter = p.filtre === 'aTraiter' && !p.recherche;

  let contenu: ReactNode;
  if (p.chargement && !p.dossiers.length) {
    contenu = <Chargement texte="Chargement des dossiers…" />;
  } else if (p.erreur && !p.dossiers.length) {
    contenu = <ErrorView erreur={p.erreur} onRetry={charger} />;
  } else if (!p.dossiers.length) {
    contenu = (
      <EmptyState
        icone="utilisateurs"
        titre="Aucun dossier pour le moment"
        message={
          role === CREATEUR
            ? 'Commencez par créer un nouveau membre avec le bouton « Nouveau membre ».'
            : 'Les dossiers apparaîtront ici dès que les RH auront créé un nouveau membre.'
        }
      />
    );
  } else if (!liste.length) {
    contenu = (
      <EmptyState
        icone={rienATraiter ? 'check' : 'recherche'}
        titre={rienATraiter ? 'Aucun dossier en attente de votre action' : 'Aucun dossier ne correspond'}
        message={
          rienATraiter
            ? 'Sélectionnez « Tous » pour consulter l’ensemble des dossiers.'
            : 'Modifiez la recherche ou le filtre.'
        }
      />
    );
  } else {
    contenu = <DossiersTable dossiers={liste} role={role} />;
  }

  return (
    <AppShell
      titre="Dossiers collaborateurs"
      sousTitre={`Suivi du cycle de vie, de l'arrivée au départ · Vue ${ROLE_INFO[role].libelle}`}
      actions={
        <>
          <button className="btn btn-secondaire" onClick={charger} disabled={p.chargement}>
            <Icone nom="actualiser" taille={16} /> Actualiser
          </button>
          {role === CREATEUR && (
            <Link href="/dossiers/nouveau" className="btn btn-primaire">
              <Icone nom="plus" taille={16} /> Nouveau membre
            </Link>
          )}
        </>
      }
    >
      {p.chargement && p.dossiers.length > 0 && <BarreChargement />}
      {p.erreur && p.dossiers.length > 0 && <ErrorBanner erreur={p.erreur} onRetry={charger} />}
      <Compteurs role={role} />
      <div className="panneau">
        <FiltreBar role={role} />
        {contenu}
      </div>
    </AppShell>
  );
}
