'use client';

// Détail d'un dossier : progression, actions, comptes, informations et historique.
// URL : /dossier?id=12 (paramètre de requête, compatible avec l'export statique).
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState, type CSSProperties } from 'react';
import { AccesSection } from '@/components/AccesSection';
import { ActionPanel } from '@/components/ActionPanel';
import { AppShell } from '@/components/AppShell';
import { BarreChargement, Chargement, ErrorBanner, ErrorView } from '@/components/Etats';
import { Icone } from '@/components/Icone';
import { Informations, MaterielDemande, Panneau } from '@/components/Panneau';
import { IdentifiantsEmploye } from '@/components/IdentifiantsEmploye';
import { LifecycleStepper } from '@/components/LifecycleStepper';
import { RequireRole } from '@/components/RequireRole';
import { StatutBadge } from '@/components/StatutBadge';
import { SuppressionMembre } from '@/components/SuppressionMembre';
import { Timeline } from '@/components/Timeline';
import { useDossiers } from '@/context/DossiersContext';
import { ApiError, versApiError } from '@/lib/api';
import { formatJour } from '@/lib/dates';
import { initiales, nomComplet, posteService } from '@/lib/normalisation';
import { couleurStatut, ROLE_INFO } from '@/lib/referentiel';
import type { Role } from '@/lib/types';
import { CREATEUR, peutSupprimer } from '@/lib/workflow';

export default function PageDossier() {
  return (
    <Suspense fallback={<Chargement />}>
      <RequireRole>{(role) => <Detail role={role} />}</RequireRole>
    </Suspense>
  );
}

const RETOUR = { href: '/dossiers', libelle: 'Tous les dossiers' };

function Detail({ role }: { role: Role }) {
  const id = Number(useSearchParams().get('id') ?? 0);
  const { parId, rafraichirDossier } = useDossiers();
  const dossier = parId(id);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<ApiError | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const router = useRouter();

  const rafraichir = useCallback(async () => {
    if (!id) {
      setErreur(new ApiError('introuvable', 'Aucun dossier indiqué dans l’adresse.'));
      return;
    }
    setChargement(true);
    setErreur(null);
    try {
      await rafraichirDossier(id);
    } catch (e) {
      setErreur(versApiError(e));
    } finally {
      setChargement(false);
    }
  }, [id, rafraichirDossier]);

  useEffect(() => {
    rafraichir();
  }, [rafraichir]);

  const actions = (
    <>
      <button className="btn btn-secondaire" onClick={rafraichir} disabled={chargement}>
        <Icone nom="actualiser" taille={16} /> Actualiser
      </button>
      {dossier && peutSupprimer(role) && (
        <button className="btn btn-danger-contour" onClick={() => setConfirmer(true)}>
          <Icone nom="corbeille" taille={16} /> Supprimer
        </button>
      )}
    </>
  );

  if (!dossier) {
    return (
      <AppShell titre={`Dossier #${id || '?'}`} retour={RETOUR} actions={actions}>
        {erreur ? <ErrorView erreur={erreur} onRetry={rafraichir} /> : <Chargement texte="Chargement du dossier…" />}
      </AppShell>
    );
  }

  return (
    <AppShell
      titre={nomComplet(dossier)}
      sousTitre={
        <>
          {posteService(dossier)} <span className="separateur">·</span> Dossier #{dossier.id}{' '}
          <span className="separateur">·</span> <StatutBadge statut={dossier.statut} />
        </>
      }
      retour={RETOUR}
      actions={actions}
      avant={
        <span className="avatar avatar-grand" style={{ '--c': couleurStatut(dossier.statut) } as CSSProperties}>
          {initiales(dossier)}
        </span>
      }
    >
      {confirmer && (
        <SuppressionMembre
          dossier={dossier}
          role={role}
          onAnnuler={() => setConfirmer(false)}
          onSupprime={() => router.replace('/dossiers')}
        />
      )}
      {chargement && <BarreChargement />}
      {erreur && <ErrorBanner erreur={erreur} onRetry={rafraichir} />}
      {dossier.demandeDepart && dossier.statut === 'MANAGER_INFORME' && (
        <div className="bandeau-info">
          <Icone nom="deconnexion" taille={18} />
          <span>
            <strong>{dossier.prenom} a demandé son départ</strong> pour le {formatJour(dossier.demandeDepart.date)}
            {dossier.demandeDepart.motif ? ` — « ${dossier.demandeDepart.motif} »` : ''}. Les RH ou le Manager
            le valident avec « Déclarer le départ ».
          </span>
        </div>
      )}
      <div className="detail-grille">
        <div className="colonne">
          <Panneau titre="Progression">
            <LifecycleStepper dossier={dossier} />
          </Panneau>
          <Panneau titre="Profession et matériels">
            <MaterielDemande dossier={dossier} />
          </Panneau>
          <Panneau titre="Actions" droite={<span className="etiquette">Rôle : {ROLE_INFO[role].libelle}</span>}>
            <ActionPanel dossier={dossier} role={role} />
          </Panneau>
          <Panneau titre="Comptes et accès">
            <AccesSection dossier={dossier} />
          </Panneau>
        </div>
        <div className="colonne">
          <Panneau titre="Informations">
            <Informations dossier={dossier} />
          </Panneau>
          {role === CREATEUR && (
            <Panneau titre="Identifiants de l'employé">
              <IdentifiantsEmploye dossier={dossier} role={role} />
            </Panneau>
          )}
          <Panneau titre="Historique">
            <Timeline evenements={dossier.historique} />
          </Panneau>
        </div>
      </div>
    </AppShell>
  );
}
