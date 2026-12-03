import type { CSSProperties } from 'react';
import { formatJour } from '@/lib/dates';
import { ETATS_ACCES, TYPES_ACCES } from '@/lib/referentiel';
import type { Dossier } from '@/lib/types';
import { Icone } from './Icone';

/** Comptes informatiques du collaborateur. */
export function AccesSection({ dossier }: { dossier: Dossier }) {
  if (!dossier.acces.length) {
    return (
      <div className="vide-ligne">
        <Icone nom="cadenas" taille={18} />
        <span>Aucun compte créé pour le moment. Les comptes sont créés par l&apos;IT à l&apos;étape « Comptes créés ».</span>
      </div>
    );
  }
  return (
    <ul className="acces-liste">
      {dossier.acces.map((a) => {
        const type = TYPES_ACCES[a.type] ?? { libelle: a.type, icone: 'cle' as const };
        const etat = ETATS_ACCES[a.etat];
        return (
          <li key={a.type} className="acces-item">
            <span className="acces-icone">
              <Icone nom={type.icone} taille={18} />
            </span>
            <div className="acces-infos">
              <div className="acces-nom">{type.libelle}</div>
              <div className="petit muted">
                {[a.identifiant, a.date ? `mis à jour le ${formatJour(a.date)}` : null].filter(Boolean).join(' · ')}
              </div>
            </div>
            <span className="badge" style={{ '--c': etat.couleur } as CSSProperties}>
              <span className="badge-point" />
              {etat.libelle}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
