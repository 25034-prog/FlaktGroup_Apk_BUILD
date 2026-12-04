'use client';

// Espace employé : chaque membre voit ici l'avancement de SON dossier,
// ses informations et ses comptes. Il ne voit pas les dossiers des autres.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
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
import { useToast } from '@/context/ToastContext';
import { ApiError, versApiError } from '@/lib/api';
import type { Compte } from '@/lib/auth';
import { formatJour, versJourISO } from '@/lib/dates';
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
          {dossier.statut === 'MANAGER_INFORME' && (
            <Panneau titre="Mon départ">
              <DemandeDepart dossier={dossier} />
            </Panneau>
          )}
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

/** L'employé demande son départ ; les RH ou le Manager le déclarent ensuite officiellement. */
function DemandeDepart({ dossier }: { dossier: Dossier }) {
  const { demanderDepart } = useDossiers();
  const { afficher } = useToast();
  const [ouvert, setOuvert] = useState(false);
  const [date, setDate] = useState('');
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const aujourdhui = versJourISO(new Date());

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (!date) return setErreur('Choisissez la date de départ souhaitée.');
    setEnvoi(true);
    try {
      await demanderDepart(dossier.id, date, motif.trim() || null);
      afficher('Demande de départ envoyée aux RH', 'succes');
      setOuvert(false);
      setDate('');
      setMotif('');
    } catch (err) {
      setErreur(versApiError(err).message);
    } finally {
      setEnvoi(false);
    }
  };

  const annuler = async () => {
    setEnvoi(true);
    try {
      await demanderDepart(dossier.id, null, null);
      afficher('Demande de départ annulée', 'info');
    } catch (err) {
      afficher(versApiError(err).message, 'erreur');
    } finally {
      setEnvoi(false);
    }
  };

  if (dossier.demandeDepart) {
    return (
      <div>
        <p>
          Vous avez demandé à partir le <strong>{formatJour(dossier.demandeDepart.date)}</strong>.
        </p>
        {dossier.demandeDepart.motif && <p className="muted">Motif : {dossier.demandeDepart.motif}</p>}
        <p className="muted">En attente de validation par les RH ou votre manager.</p>
        <button className="btn btn-secondaire" onClick={annuler} disabled={envoi}>
          <Icone nom="fermer" taille={16} /> Annuler ma demande
        </button>
      </div>
    );
  }

  if (!ouvert) {
    return (
      <div>
        <p className="muted">
          Vous quittez l&apos;entreprise ? Envoyez votre demande : les RH ou votre manager la valideront.
        </p>
        <button className="btn btn-secondaire" onClick={() => setOuvert(true)}>
          <Icone nom="deconnexion" taille={16} /> Demander mon départ
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={envoyer} noValidate>
      <label className="champ">
        <span>Date de départ souhaitée</span>
        <input type="date" min={aujourdhui} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="champ">
        <span>Motif (facultatif)</span>
        <textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} />
      </label>
      {erreur && (
        <div className="alerte-erreur" role="alert">
          <Icone nom="alerte" taille={16} /> {erreur}
        </div>
      )}
      <div className="formulaire-actions">
        <button type="button" className="btn btn-secondaire" onClick={() => setOuvert(false)} disabled={envoi}>
          Annuler
        </button>
        <button type="submit" className="btn btn-primaire" disabled={envoi}>
          <Icone nom="envoi" taille={16} /> Envoyer la demande
        </button>
      </div>
    </form>
  );
}
