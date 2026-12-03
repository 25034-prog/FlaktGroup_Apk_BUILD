import Link from 'next/link';
import type { CSSProperties } from 'react';
import { formatJour } from '@/lib/dates';
import { initiales, nomComplet, posteService } from '@/lib/normalisation';
import { couleurStatut, STATUTS } from '@/lib/referentiel';
import type { Dossier, Role } from '@/lib/types';
import { estAMonTour, progression } from '@/lib/workflow';
import { StatutBadge } from './StatutBadge';

/** Carte d'un dossier dans la liste du tableau de bord. */
export function DossierCard({ dossier, role }: { dossier: Dossier; role: Role }) {
  const aMonTour = estAMonTour(dossier.statut, role);
  const couleur = couleurStatut(dossier.statut);
  const ligneDate =
    STATUTS[dossier.statut].phase === 'arrivee'
      ? `Arrivée le ${formatJour(dossier.dateArrivee)}`
      : `Départ le ${formatJour(dossier.dateDepart)}`;

  return (
    <Link
      href={`/dossier?id=${dossier.id}`}
      className={`card dossier-card${aMonTour ? ' a-traiter' : ''}`}
      style={{ '--c': couleur } as CSSProperties}
    >
      <div className="dossier-card-haut">
        <div className="avatar">{initiales(dossier)}</div>
        <div className="dossier-card-infos">
          <div className="dossier-nom">{nomComplet(dossier)}</div>
          <div className="muted ellipsis">{posteService(dossier)}</div>
          <div className="petit muted">{ligneDate}</div>
        </div>
        <div className="dossier-card-droite">
          <StatutBadge statut={dossier.statut} compact />
          {aMonTour && <span className="pastille-action">Action requise</span>}
        </div>
      </div>
      <div className="progress">
        <div className="progress-barre" style={{ width: `${Math.round(progression(dossier.statut) * 100)}%` }} />
      </div>
    </Link>
  );
}
