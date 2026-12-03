'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { FILTRES, useDossiers, type FiltreDossier } from '@/context/DossiersContext';
import type { IconeNom } from '@/lib/icones';
import { COULEURS } from '@/lib/referentiel';
import type { Role } from '@/lib/types';
import { Icone } from './Icone';

const INDICATEURS: { id: FiltreDossier; libelle: string; icone: IconeNom; couleur: string }[] = [
  { id: 'aTraiter', libelle: 'À traiter', icone: 'drapeau', couleur: COULEURS.aTraiter },
  { id: 'arrivee', libelle: 'Arrivées en cours', icone: 'connexion', couleur: COULEURS.arrivee },
  { id: 'pause', libelle: 'En pause', icone: 'pause', couleur: COULEURS.pause },
  { id: 'depart', libelle: 'Départs en cours', icone: 'deconnexion', couleur: COULEURS.depart },
  { id: 'fermes', libelle: 'Clôturés', icone: 'cadenas', couleur: COULEURS.ferme },
];

/** Indicateurs clés : un clic applique le filtre correspondant. */
export function Compteurs({ role }: { role: Role }) {
  const { compter, filtre, setFiltre } = useDossiers();
  return (
    <div className="kpis">
      {INDICATEURS.map((k) => (
        <button
          key={k.id}
          className={`kpi${filtre === k.id ? ' selectionne' : ''}`}
          style={{ '--c': k.couleur } as CSSProperties}
          onClick={() => setFiltre(k.id)}
        >
          <span className="kpi-icone">
            <Icone nom={k.icone} taille={18} />
          </span>
          <span className="kpi-texte">
            <span className="kpi-valeur">{compter(k.id, role)}</span>
            <span className="kpi-libelle">{k.libelle}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Barre d'outils : recherche (avec léger délai) + onglets de filtre. */
export function FiltreBar({ role }: { role: Role }) {
  const { recherche, setRecherche, filtre, setFiltre, compter } = useDossiers();
  const [texte, setTexte] = useState(recherche);

  useEffect(() => {
    const t = setTimeout(() => setRecherche(texte), 250);
    return () => clearTimeout(t);
  }, [texte, setRecherche]);

  return (
    <div className="barre-outils">
      <div className="onglets" role="tablist">
        {FILTRES.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filtre === f.id}
            className={`onglet${filtre === f.id ? ' actif' : ''}`}
            onClick={() => setFiltre(f.id)}
          >
            {f.libelle}
            <span className="onglet-compte">{compter(f.id, role)}</span>
          </button>
        ))}
      </div>
      <label className="recherche">
        <Icone nom="recherche" taille={16} />
        <input
          type="search"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          placeholder="Rechercher un collaborateur…"
          aria-label="Rechercher un collaborateur"
        />
      </label>
    </div>
  );
}
