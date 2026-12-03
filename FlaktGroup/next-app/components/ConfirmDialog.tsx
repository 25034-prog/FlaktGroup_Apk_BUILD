'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { IconeNom } from '@/lib/icones';
import { Icone } from './Icone';

interface Props {
  titre: string;
  message: ReactNode;
  libelleConfirmer: string;
  icone?: IconeNom;
  danger?: boolean;
  onConfirmer: () => Promise<void> | void;
  onAnnuler: () => void;
}

/** Fenêtre de confirmation (ex. suppression d'un membre). */
export function ConfirmDialog({
  titre,
  message,
  libelleConfirmer,
  icone = 'alerte',
  danger = false,
  onConfirmer,
  onAnnuler,
}: Props) {
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !enCours) onAnnuler();
    };
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onAnnuler, enCours]);

  const confirmer = async () => {
    setEnCours(true);
    try {
      await onConfirmer();
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="modal-fond" onMouseDown={() => !enCours && onAnnuler()}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titre-confirmation"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={`modal-icone${danger ? ' modal-icone-danger' : ''}`}>
          <Icone nom={icone} taille={22} />
        </div>
        <h2 id="titre-confirmation">{titre}</h2>
        <div className="modal-message">{message}</div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondaire" onClick={onAnnuler} disabled={enCours}>
            Annuler
          </button>
          <button
            type="button"
            className={danger ? 'btn btn-danger' : 'btn btn-primaire'}
            onClick={confirmer}
            disabled={enCours}
            autoFocus
          >
            {enCours && <span className="spinner spinner-petit" aria-hidden />}
            {libelleConfirmer}
          </button>
        </div>
      </div>
    </div>
  );
}
