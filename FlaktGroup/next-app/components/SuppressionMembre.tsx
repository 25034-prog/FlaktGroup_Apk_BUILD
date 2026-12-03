'use client';

import { useDossiers } from '@/context/DossiersContext';
import { useToast } from '@/context/ToastContext';
import { versApiError } from '@/lib/api';
import { nomComplet } from '@/lib/normalisation';
import type { Dossier, Role } from '@/lib/types';
import { ConfirmDialog } from './ConfirmDialog';

/** Confirmation puis suppression d'un membre (dossier, historique et compte employé). */
export function SuppressionMembre({
  dossier,
  role,
  onAnnuler,
  onSupprime,
}: {
  dossier: Dossier;
  role: Role;
  onAnnuler: () => void;
  onSupprime?: () => void;
}) {
  const { supprimer } = useDossiers();
  const { afficher } = useToast();

  return (
    <ConfirmDialog
      danger
      icone="corbeille"
      titre="Supprimer ce membre ?"
      message={
        <>
          <p>
            Le dossier de <strong>{nomComplet(dossier)}</strong>, son historique, ses accès et son compte employé
            seront supprimés.
          </p>
          <p className="muted">Cette action est définitive.</p>
        </>
      }
      libelleConfirmer="Supprimer définitivement"
      onAnnuler={onAnnuler}
      onConfirmer={async () => {
        try {
          await supprimer(dossier, role);
          afficher(`${nomComplet(dossier)} a été supprimé`, 'succes');
          onSupprime?.();
        } catch (e) {
          afficher(versApiError(e).message, 'erreur');
          onAnnuler();
        }
      }}
    />
  );
}
