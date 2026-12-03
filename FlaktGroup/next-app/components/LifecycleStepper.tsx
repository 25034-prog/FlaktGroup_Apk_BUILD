import type { CSSProperties } from 'react';
import { dernierCommentaire } from '@/lib/normalisation';
import { COULEURS, ETAPES_ARRIVEE, ETAPES_DEPART, estFerme, estPause, STATUTS } from '@/lib/referentiel';
import type { Dossier, Statut } from '@/lib/types';
import { Icone } from './Icone';

type Etat = 'fait' | 'courant' | 'pause' | 'futur';

function etatDe(etape: Statut, actuel: Statut): Etat {
  if (estFerme(actuel)) return 'fait';
  const o = STATUTS[etape].ordre;
  const a = STATUTS[actuel].ordre;
  if (o < a) return 'fait';
  if (o === a) return estPause(actuel) ? 'pause' : 'courant';
  return 'futur';
}

/** Progression en deux phases. EN_PAUSE_INVESTISSEMENT s'affiche en orange sur « Vérification IT ». */
export function LifecycleStepper({ dossier }: { dossier: Dossier }) {
  const motif = estPause(dossier.statut) ? dernierCommentaire(dossier) : null;
  return (
    <div className="stepper">
      <Phase titre="Arrivée" couleur={COULEURS.arrivee} etapes={ETAPES_ARRIVEE} actuel={dossier.statut} depart={0} />
      {estPause(dossier.statut) && (
        <div className="bandeau-pause">
          <Icone nom="pause" taille={18} />
          <div>
            <strong>Dossier en pause : investissement matériel en attente.</strong>
            {motif && <div>Motif : {motif}</div>}
          </div>
        </div>
      )}
      <Phase titre="Départ" couleur={COULEURS.depart} etapes={ETAPES_DEPART} actuel={dossier.statut} depart={ETAPES_ARRIVEE.length} />
    </div>
  );
}

function Phase({
  titre,
  couleur,
  etapes,
  actuel,
  depart,
}: {
  titre: string;
  couleur: string;
  etapes: Statut[];
  actuel: Statut;
  depart: number;
}) {
  return (
    <div className="phase">
      <div className="phase-titre" style={{ color: couleur }}>
        Phase {depart === 0 ? 1 : 2} · {titre}
      </div>
      <ol className="etapes">
        {etapes.map((s, i) => {
          const etat = etatDe(s, actuel);
          const c =
            etat === 'fait'
              ? COULEURS.valide
              : etat === 'pause'
                ? COULEURS.pause
                : etat === 'courant'
                  ? couleur
                  : COULEURS.futur;
          return (
            <li
              key={s}
              className={`etape etape-${etat}${i === 0 ? ' premiere' : ''}${i === etapes.length - 1 ? ' derniere' : ''}`}
              style={{ '--c': c } as CSSProperties}
              aria-current={etat === 'courant' || etat === 'pause' ? 'step' : undefined}
            >
              <div className="etape-ligne">
                <span className="trait trait-gauche" />
                <span className="rond">
                  {etat === 'fait' ? (
                    <Icone nom="check" taille={15} epaisseur={2.6} />
                  ) : etat === 'pause' ? (
                    <Icone nom="pause" taille={13} epaisseur={2.4} />
                  ) : (
                    depart + i + 1
                  )}
                </span>
                <span className="trait trait-droit" />
              </div>
              <span className="etape-libelle">{etat === 'pause' ? 'En pause' : STATUTS[s].libelle}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
