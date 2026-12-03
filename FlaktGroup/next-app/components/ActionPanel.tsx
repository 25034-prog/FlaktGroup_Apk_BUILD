'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { useDossiers } from '@/context/DossiersContext';
import { useToast } from '@/context/ToastContext';
import { versApiError } from '@/lib/api';
import { estFerme, ROLE_INFO, STATUTS } from '@/lib/referentiel';
import type { Dossier, ParametresEtape, Role } from '@/lib/types';
import { actionsPour, responsables, type Transition } from '@/lib/workflow';
import { ActionDialog } from './ActionDialog';
import { Icone } from './Icone';

/**
 * Actions disponibles pour le rôle connecté sur ce dossier.
 * Tout est piloté par actionsPour() : aucun bouton « en dur ».
 */
export function ActionPanel({ dossier, role }: { dossier: Dossier; role: Role }) {
  const { executer, actionEnCours } = useDossiers();
  const { afficher } = useToast();
  const [ouverte, setOuverte] = useState<Transition | null>(null);
  const enCours = actionEnCours(dossier.id);
  const actions = actionsPour(dossier.statut, role);

  const fermer = useCallback(() => setOuverte(null), []);

  const valider = async (t: Transition, p: ParametresEtape) => {
    setOuverte(null);
    try {
      const res = await executer(dossier, t, role, p);
      afficher(`Étape validée : ${STATUTS[res.dossier.statut].libelle}`, 'succes');
      if (res.avertissement) afficher(res.avertissement, 'alerte');
    } catch (e) {
      afficher(versApiError(e).message, 'erreur');
    }
  };

  let contenu: ReactNode;
  if (estFerme(dossier.statut)) {
    contenu = (
      <div className="vide-ligne">
        <Icone nom="cadenas" taille={18} />
        <span>Dossier clôturé : tous les comptes ont été fermés. Aucune action possible.</span>
      </div>
    );
  } else if (!actions.length) {
    const qui = responsables(dossier.statut)
      .map((r) => ROLE_INFO[r].libelle)
      .join(' ou ');
    contenu = (
      <div className="vide-ligne">
        <Icone nom="horloge" taille={18} />
        <span>
          Aucune action pour votre rôle ({ROLE_INFO[role].libelle}). En attente de : <strong>{qui}</strong>.
        </span>
      </div>
    );
  } else {
    contenu = (
      <div className="actions">
        {actions.map((t) => (
          <button
            key={t.vers}
            className={`action-carte${t.alternative ? ' action-alternative' : ''}`}
            disabled={enCours}
            onClick={() => setOuverte(t)}
          >
            <span className="action-icone">
              {enCours ? <span className="spinner spinner-petit" aria-hidden /> : <Icone nom={t.icone} taille={18} />}
            </span>
            <span className="action-texte">
              <strong>{t.libelle}</strong>
              <small>{t.description}</small>
            </span>
            <Icone nom="chevronDroite" taille={18} className="action-fleche" />
          </button>
        ))}
      </div>
    );
  }

  return (
    <>
      {contenu}
      {ouverte && (
        <ActionDialog
          dossier={dossier}
          transition={ouverte}
          onAnnuler={fermer}
          onValider={(p) => valider(ouverte, p)}
        />
      )}
    </>
  );
}
