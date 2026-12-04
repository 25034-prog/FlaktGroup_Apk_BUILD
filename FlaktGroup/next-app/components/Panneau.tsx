import type { ReactNode } from 'react';
import { formatJour } from '@/lib/dates';
import type { Dossier } from '@/lib/types';

/** Bloc blanc avec un titre (structure commune des pages de détail). */
export function Panneau({ titre, children, droite }: { titre: string; children: ReactNode; droite?: ReactNode }) {
  return (
    <section className="panneau">
      <div className="panneau-entete">
        <h2>{titre}</h2>
        {droite}
      </div>
      <div className="panneau-corps">{children}</div>
    </section>
  );
}

/** Profession et matériels demandés par les RH, mis en avant pour la vérification IT. */
export function MaterielDemande({ dossier }: { dossier: Dossier }) {
  return (
    <dl className="infos-liste">
      <div className="infos-ligne">
        <dt>Profession</dt>
        <dd>{dossier.poste || '—'}</dd>
      </div>
      <div className="infos-ligne">
        <dt>Matériels nécessaires</dt>
        <dd className="texte-libre">{dossier.materiel.length ? dossier.materiel.join(', ') : '—'}</dd>
      </div>
    </dl>
  );
}

/** Liste « libellé : valeur » des informations d'un dossier. */
export function Informations({ dossier, sansNote = false }: { dossier: Dossier; sansNote?: boolean }) {
  const lignes: [string, string][] = [
    ['Email', dossier.email || '—'],
    ['Poste', dossier.poste || '—'],
    ['Service', dossier.service || '—'],
    ['Manager', dossier.managerNom || '—'],
    ["Date d'arrivée", formatJour(dossier.dateArrivee)],
    ['Date de départ', dossier.dateDepart ? formatJour(dossier.dateDepart) : '—'],
    ['Matériel', dossier.materiel.length ? dossier.materiel.join(', ') : '—'],
  ];
  return (
    <dl className="infos-liste">
      {lignes.map(([k, v]) => (
        <div key={k} className="infos-ligne">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
      {!sansNote && dossier.commentaire && (
        <div className="infos-ligne">
          <dt>Note RH</dt>
          <dd>{dossier.commentaire}</dd>
        </div>
      )}
    </dl>
  );
}
