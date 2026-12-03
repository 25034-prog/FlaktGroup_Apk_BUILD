import type { CSSProperties } from 'react';
import { couleurStatut, STATUTS } from '@/lib/referentiel';
import type { Statut } from '@/lib/types';

/** Pastille de statut : point coloré + libellé. */
export function StatutBadge({ statut }: { statut: Statut; compact?: boolean }) {
  return (
    <span className="badge" style={{ '--c': couleurStatut(statut) } as CSSProperties}>
      <span className="badge-point" />
      {STATUTS[statut].libelle}
    </span>
  );
}
