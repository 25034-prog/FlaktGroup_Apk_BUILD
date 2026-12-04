'use client';

import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { formatJour } from '@/lib/dates';
import { initiales, nomComplet, posteService } from '@/lib/normalisation';
import { couleurStatut, STATUTS } from '@/lib/referentiel';
import type { Dossier, Role } from '@/lib/types';
import { estAMonTour, peutSupprimer, progression } from '@/lib/workflow';
import { Icone } from './Icone';
import { StatutBadge } from './StatutBadge';
import { SuppressionMembre } from './SuppressionMembre';

/** Tableau des dossiers (ligne cliquable → détail). */
export function DossiersTable({ dossiers, role }: { dossiers: Dossier[]; role: Role }) {
  const router = useRouter();
  const ouvrir = (d: Dossier) => router.push(`/dossier?id=${d.id}`);
  const [aSupprimer, setASupprimer] = useState<Dossier | null>(null);
  const suppression = peutSupprimer(role);

  return (
    <div className="table-conteneur">
      <table className="table">
        <thead>
          <tr>
            <th>Collaborateur</th>
            <th className="col-poste">Poste</th>
            <th>Statut</th>
            <th className="col-progression">Progression</th>
            <th className="col-date">Date clé</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {dossiers.map((d) => {
            const aMonTour = estAMonTour(d.statut, role);
            const arrivee = STATUTS[d.statut].phase === 'arrivee';
            const pct = Math.round(progression(d.statut) * 100);
            return (
              <tr
                key={d.id}
                tabIndex={0}
                onClick={() => ouvrir(d)}
                onKeyDown={(e) => e.key === 'Enter' && ouvrir(d)}
                className={aMonTour ? 'ligne-a-traiter' : undefined}
              >
                <td>
                  <div className="cellule-personne">
                    <span className="avatar" style={{ '--c': couleurStatut(d.statut) } as CSSProperties}>
                      {initiales(d)}
                    </span>
                    <div>
                      <div className="personne-nom">{nomComplet(d)}</div>
                      <div className="personne-email">{d.email || '—'}</div>
                      {d.demandeDepart && d.statut === 'MANAGER_INFORME' && (
                        <div className="a-traiter">
                          <span className="a-traiter-point" /> Départ demandé
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="col-poste muted">{posteService(d)}</td>
                <td>
                  <StatutBadge statut={d.statut} />
                  {aMonTour && (
                    <div className="a-traiter">
                      <span className="a-traiter-point" /> Action requise
                    </div>
                  )}
                </td>
                <td className="col-progression">
                  <div className="progression">
                    <div className="progression-barre">
                      <span style={{ width: `${pct}%`, background: couleurStatut(d.statut) }} />
                    </div>
                    <span className="progression-pct">{pct}%</span>
                  </div>
                </td>
                <td className="col-date">
                  <div>{formatJour(arrivee ? d.dateArrivee : d.dateDepart)}</div>
                  <div className="petit muted">{arrivee ? 'Arrivée' : 'Départ'}</div>
                </td>
                <td className="col-ouvrir">
                  <div className="ligne-actions">
                    {suppression && (
                      <button
                        className="bouton-icone bouton-icone-danger"
                        title={`Supprimer ${nomComplet(d)}`}
                        aria-label={`Supprimer ${nomComplet(d)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setASupprimer(d);
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <Icone nom="corbeille" taille={16} />
                      </button>
                    )}
                    <Icone nom="chevronDroite" taille={18} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {aSupprimer && (
        <SuppressionMembre
          dossier={aSupprimer}
          role={role}
          onAnnuler={() => setASupprimer(null)}
          onSupprime={() => setASupprimer(null)}
        />
      )}
    </div>
  );
}
