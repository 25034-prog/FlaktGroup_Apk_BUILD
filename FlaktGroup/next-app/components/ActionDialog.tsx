'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { versJourISO } from '@/lib/dates';
import { nomComplet } from '@/lib/normalisation';
import { COULEURS, couleurStatut, STATUTS } from '@/lib/referentiel';
import type { Dossier, ParametresEtape } from '@/lib/types';
import type { Transition } from '@/lib/workflow';
import { Icone } from './Icone';

interface Props {
  dossier: Dossier;
  transition: Transition;
  onAnnuler: () => void;
  onValider: (p: ParametresEtape) => void;
}

/** Fenêtre de confirmation d'une étape, avec les champs exigés par la transition. */
export function ActionDialog({ dossier, transition: t, onAnnuler, onValider }: Props) {
  const motifObligatoire = t.champs.includes('commentaire');
  const besoinDate = t.champs.includes('dateDepart');
  const besoinRestitution = t.champs.includes('materielRestitue');

  const [commentaire, setCommentaire] = useState('');
  // pré-remplie avec la date souhaitée par l'employé, s'il a demandé son départ
  const [dateDepart, setDateDepart] = useState(dossier.demandeDepart?.date ?? '');
  const [restitue, setRestitue] = useState(false);
  const [erreurs, setErreurs] = useState<{ commentaire?: string; date?: string }>({});

  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onAnnuler();
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onAnnuler]);

  const couleur = t.alternative ? COULEURS.pause : couleurStatut(t.vers);

  const soumettre = (e: FormEvent) => {
    e.preventDefault();
    const err: typeof erreurs = {};
    if (motifObligatoire && !commentaire.trim()) err.commentaire = 'Le motif est obligatoire.';
    if (besoinDate && !dateDepart) err.date = 'La date de départ est obligatoire.';
    setErreurs(err);
    if (Object.keys(err).length) return;
    onValider({
      commentaire: commentaire.trim() || null,
      dateDepart: besoinDate ? dateDepart : null,
      materielRestitue: besoinRestitution ? restitue : null,
    });
  };

  const unAnAvant = new Date();
  unAnAvant.setFullYear(unAnAvant.getFullYear() - 1);

  return (
    <div className="modal-fond" onMouseDown={onAnnuler}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-action"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={soumettre}
      >
        <div className="modal-icone" style={{ color: couleur, background: `color-mix(in srgb, ${couleur} 12%, #fff)` }}>
          <Icone nom={t.icone} taille={22} />
        </div>
        <h2 id="titre-action">{t.libelle}</h2>
        <p className="modal-sous-titre">
          <strong>{nomComplet(dossier)}</strong> : {STATUTS[t.de].libelle} → {STATUTS[t.vers].libelle}
        </p>
        <p className="muted">{t.description}</p>

        {besoinDate && (
          <label className="champ">
            <span>Date de départ *</span>
            <input
              type="date"
              value={dateDepart}
              min={versJourISO(unAnAvant)}
              onChange={(e) => setDateDepart(e.target.value)}
            />
            {erreurs.date && <small className="erreur-champ">{erreurs.date}</small>}
          </label>
        )}

        <label className="champ">
          <span>{motifObligatoire ? 'Motif (obligatoire) *' : 'Commentaire (facultatif)'}</span>
          <textarea
            rows={3}
            autoFocus={motifObligatoire}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            placeholder={motifObligatoire ? 'Ex. : écran 27" en rupture, commande en cours' : ''}
          />
          {erreurs.commentaire && <small className="erreur-champ">{erreurs.commentaire}</small>}
        </label>

        {besoinRestitution && (
          <label className="case">
            <input type="checkbox" checked={restitue} onChange={(e) => setRestitue(e.target.checked)} />
            <span>
              Matériel restitué et données récupérées
              <small className="muted"> — obligatoire avant la fermeture définitive</small>
            </span>
          </label>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondaire" onClick={onAnnuler}>
            Annuler
          </button>
          <button
            type="submit"
            className={t.alternative ? 'btn btn-avertissement' : 'btn btn-primaire'}
            disabled={besoinRestitution && !restitue}
          >
            Confirmer
          </button>
        </div>
      </form>
    </div>
  );
}
