import type { CSSProperties } from 'react';
import { formatComplet } from '@/lib/dates';
import { couleurStatut, ROLE_INFO, STATUTS } from '@/lib/referentiel';
import type { Evenement } from '@/lib/types';
import { EmptyState } from './Etats';
import { Icone } from './Icone';

/** Historique chronologique du dossier : qui, quoi, quand, pourquoi. */
export function Timeline({ evenements }: { evenements: Evenement[] }) {
  if (!evenements.length) return <EmptyState icone="horloge" titre="Aucun événement" />;
  return (
    <ol className="timeline">
      {[...evenements].reverse().map((e, i) => {
        const qui = e.auteur ?? (e.role ? ROLE_INFO[e.role].libelle : 'Système');
        return (
          <li key={i} className="tl-item" style={{ '--c': couleurStatut(e.statut) } as CSSProperties}>
            <span className="tl-rond">
              <Icone nom={STATUTS[e.statut].icone} taille={14} />
            </span>
            <div className="tl-contenu">
              <div className="tl-titre">{STATUTS[e.statut].libelle}</div>
              <div className="tl-meta">
                {qui} · {formatComplet(e.date)}
              </div>
              {e.commentaire && <div className="tl-commentaire">{e.commentaire}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
