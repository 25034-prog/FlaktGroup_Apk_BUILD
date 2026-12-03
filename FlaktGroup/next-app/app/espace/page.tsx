'use client';

// Espace employé : chaque membre voit ici l'avancement de SON dossier,
// ses informations et ses comptes. Il ne voit pas les dossiers des autres.
import { useCallback, useEffect, useState } from 'react';
import { AccesSection } from '@/components/AccesSection';
import { AppShell } from '@/components/AppShell';
import { Chargement, ErrorView } from '@/components/Etats';
import { Icone } from '@/components/Icone';
import { LifecycleStepper } from '@/components/LifecycleStepper';
import { Informations, Panneau } from '@/components/Panneau';
import { RequireEmploye } from '@/components/RequireRole';
import { StatutBadge } from '@/components/StatutBadge';
import { Timeline } from '@/components/Timeline';
import { useDossiers } from '@/context/DossiersContext';
import { ApiError, versApiError } from '@/lib/api';
import type { Compte } from '@/lib/auth';
import { formatJour } from '@/lib/dates';
import type { Dossier, Statut } from '@/lib/types';

export default function PageEspace() {
  return <RequireEmploye>{(compte) => <Espace compte={compte} />}</RequireEmploye>;
}

function message(statut: Statut, d: Dossier): string {
  switch (statut) {
    case 'DEMANDE_CREEE':
      return "Votre dossier a été créé par les RH. L'équipe IT va prochainement préparer votre arrivée.";
    case 'VERIFICATION_IT':
      return "L'équipe IT vérifie le matériel nécessaire à votre arrivée.";
    case 'EN_PAUSE_INVESTISSEMENT':
      return 'Une partie de votre matériel est en commande. Votre dossier reprendra dès sa réception.';
    case 'MATERIEL_OK':
      return "Votre matériel est prêt. L'équipe IT va maintenant créer vos comptes informatiques.";
    case 'COMPTE_CREE':
      return 'Vos comptes informatiques sont créés. Votre manager va être informé.';
    case 'MANAGER_INFORME':
      return `Tout est prêt : votre manager vous accueillera le ${formatJour(d.dateArrivee)}. Bienvenue !`;
    case 'DEPART_DECLARE':
      return `Votre départ est prévu le ${formatJour(d.dateDepart)}. L'équipe IT prépare la clôture de vos accès.`;
    case 'EN_SUIVI_MAIL':
      return 'Vos comptes sont désactivés et vos e-mails sont redirigés vers votre manager.';
    case 'RAPPEL_ENVOYE':
      return 'Merci de restituer votre matériel (ordinateur, badge…) et de récupérer vos données personnelles.';
    case 'FERME':
      return 'Votre dossier est clôturé. Merci pour votre engagement et bonne continuation.';
  }
}

function Espace({ compte }: { compte: Compte }) {
  const { parId, rafraichirDossier } = useDossiers();
  const id = compte.dossierId ?? 0;
  const dossier = parId(id);
  const [erreur, setErreur] = useState<ApiError | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      await rafraichirDossier(id);
    } catch (e) {
      setErreur(versApiError(e));
    }
  }, [id, rafraichirDossier]);

  useEffect(() => {
    charger();
  }, [charger]);

  const actions = (
    <button className="btn btn-secondaire" onClick={charger}>
      <Icone nom="actualiser" taille={16} /> Actualiser
    </button>
  );

  if (!dossier) {
    return (
      <AppShell titre="Mon espace" actions={actions}>
        {erreur ? <ErrorView erreur={erreur} onRetry={charger} /> : <Chargement texte="Chargement de votre dossier…" />}
      </AppShell>
    );
  }

  return (
    <AppShell titre={`Bonjour ${dossier.prenom}`} sousTitre="Votre espace employé" actions={actions}>
      <div className="bienvenue">
        <span className="bienvenue-icone">
          <Icone nom="info" taille={20} />
        </span>
        <div className="bienvenue-texte">
          <div className="bienvenue-statut">
            Étape actuelle : <StatutBadge statut={dossier.statut} />
          </div>
          <p>{message(dossier.statut, dossier)}</p>
        </div>
      </div>

      <div className="detail-grille">
        <div className="colonne">
          <Panneau titre="Mon parcours">
            <LifecycleStepper dossier={dossier} />
          </Panneau>
          <Panneau titre="Mes comptes">
            <AccesSection dossier={dossier} />
          </Panneau>
        </div>
        <div className="colonne">
          <Panneau titre="Mes informations">
            <Informations dossier={dossier} sansNote />
          </Panneau>
          <Panneau titre="Historique">
            <Timeline evenements={dossier.historique} />
          </Panneau>
        </div>
      </div>
    </AppShell>
  );
}
