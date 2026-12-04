'use client';

// État partagé des dossiers : liste, filtres, recherche, chargement, erreurs, actions.
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, versApiError } from '@/lib/api';
import type { Identifiants } from '@/lib/auth';
import { config } from '@/lib/config';
import { horodatage } from '@/lib/dates';
import { correspond, derniereActivite } from '@/lib/normalisation';
import { estFerme, estPause, STATUTS } from '@/lib/referentiel';
import type { DemandeArrivee, Dossier, EtatAcces, ParametresEtape, Role, Statut } from '@/lib/types';
import { estAMonTour, transitionValide, type Transition } from '@/lib/workflow';

export type FiltreDossier = 'aTraiter' | 'tous' | 'arrivee' | 'pause' | 'depart' | 'fermes';

export const FILTRES: { id: FiltreDossier; libelle: string }[] = [
  { id: 'aTraiter', libelle: 'À traiter' },
  { id: 'tous', libelle: 'Tous' },
  { id: 'arrivee', libelle: 'Arrivées' },
  { id: 'pause', libelle: 'En pause' },
  { id: 'depart', libelle: 'Départs' },
  { id: 'fermes', libelle: 'Fermés' },
];

export function accepte(f: FiltreDossier, d: Dossier, role: Role): boolean {
  switch (f) {
    case 'aTraiter':
      return estAMonTour(d.statut, role);
    case 'tous':
      return true;
    case 'arrivee':
      return STATUTS[d.statut].phase === 'arrivee' && !estPause(d.statut);
    case 'pause':
      return estPause(d.statut);
    case 'depart':
      return STATUTS[d.statut].phase === 'depart';
    case 'fermes':
      return estFerme(d.statut);
  }
}

export interface ResultatAction {
  dossier: Dossier;
  /** Avertissement non bloquant (ex. accès non synchronisés). */
  avertissement?: string;
}

interface DossiersCtx {
  dossiers: Dossier[];
  chargement: boolean;
  dejaCharge: boolean;
  erreur: ApiError | null;
  recherche: string;
  filtre: FiltreDossier;
  setRecherche: (v: string) => void;
  setFiltre: (f: FiltreDossier) => void;
  charger: () => Promise<void>;
  rafraichirDossier: (id: number) => Promise<Dossier>;
  creer: (d: DemandeArrivee, role: Role) => Promise<{ dossier: Dossier; identifiants: Identifiants }>;
  supprimer: (d: Dossier, role: Role) => Promise<void>;
  /** Employé : demande son départ (date + motif) ou l'annule (date = null). */
  demanderDepart: (id: number, date: string | null, motif: string | null) => Promise<Dossier>;
  executer: (d: Dossier, t: Transition, role: Role, p: ParametresEtape) => Promise<ResultatAction>;
  actionEnCours: (id: number) => boolean;
  parId: (id: number) => Dossier | undefined;
  filtrer: (role: Role) => Dossier[];
  compter: (f: FiltreDossier, role: Role) => number;
}

const Ctx = createContext<DossiersCtx | null>(null);

export function DossiersProvider({ children }: { children: ReactNode }) {
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [chargement, setChargement] = useState(false);
  const [dejaCharge, setDejaCharge] = useState(false);
  const [erreur, setErreur] = useState<ApiError | null>(null);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<FiltreDossier>('aTraiter');
  const [enCours, setEnCours] = useState<number[]>([]);
  const chargementRef = useRef(false);

  const remplacer = useCallback((d: Dossier) => {
    setDossiers((prev) => {
      const i = prev.findIndex((x) => x.id === d.id);
      if (i < 0) return [d, ...prev];
      const copie = [...prev];
      copie[i] = d;
      return copie;
    });
  }, []);

  const charger = useCallback(async () => {
    if (chargementRef.current) return;
    chargementRef.current = true;
    setChargement(true);
    setErreur(null);
    try {
      setDossiers(await api.getDossiers());
      setDejaCharge(true);
    } catch (e) {
      setErreur(versApiError(e));
    } finally {
      chargementRef.current = false;
      setChargement(false);
    }
  }, []);

  const rafraichirDossier = useCallback(
    async (id: number) => {
      const d = await api.getDossier(id);
      remplacer(d);
      return d;
    },
    [remplacer],
  );

  /** Crée le dossier ET le compte de connexion de l'employé (Espace employé). */
  const creer = useCallback(
    async (demande: DemandeArrivee, role: Role) => {
      const { dossier, identifiants } = await api.creerMembre(demande, role);
      remplacer(dossier);
      return { dossier, identifiants };
    },
    [remplacer],
  );

  /** Supprime le dossier (et son historique) ainsi que le compte employé associé. */
  const supprimer = useCallback(async (d: Dossier, role: Role) => {
    await api.supprimerDossier(d.id, role);
    setDossiers((prev) => prev.filter((x) => x.id !== d.id));
  }, []);

  const demanderDepart = useCallback(
    async (id: number, date: string | null, motif: string | null) => {
      const d = await api.demanderDepart(id, date, motif);
      remplacer(d);
      return d;
    },
    [remplacer],
  );

  /** Appelle ?action=acces aux étapes qui touchent les comptes. */
  const synchroniserAcces = useCallback(async (d: Dossier, vers: Statut, role: Role) => {
    if (!config.syncAccesAutomatique) return d;
    let etat: EtatAcces;
    if (vers === 'COMPTE_CREE') etat = 'ACTIF';
    else if (vers === 'EN_SUIVI_MAIL') etat = 'DESACTIVE';
    else if (vers === 'FERME') etat = 'SUPPRIME';
    else return d;

    const types =
      vers === 'COMPTE_CREE' || d.acces.length === 0 ? config.typesAcces : d.acces.map((a) => a.type);
    let acces = d.acces;
    for (const type of types) {
      acces = await api.majAcces(d.id, type, etat, role);
    }
    return { ...d, acces };
  }, []);

  const executer = useCallback(
    async (dossier: Dossier, t: Transition, role: Role, p: ParametresEtape): Promise<ResultatAction> => {
      if (!transitionValide(dossier.statut, t.vers, role)) throw ApiError.transitionInvalide();
      setEnCours((ids) => [...ids, dossier.id]);
      try {
        let maj = await api.changerEtape(dossier.id, t.vers, role, p);
        let avertissement: string | undefined;
        try {
          maj = await synchroniserAcces(maj, t.vers, role);
        } catch (e) {
          avertissement = `Étape validée, mais accès non mis à jour : ${versApiError(e).message}`;
        }
        remplacer(maj);
        return { dossier: maj, avertissement };
      } catch (e) {
        const err = versApiError(e);
        if (err.type === 'conflit') {
          // Le dossier a bougé ailleurs (autre appli de l'équipe) : on recharge.
          try {
            await rafraichirDossier(dossier.id);
          } catch {
            /* ignore */
          }
        }
        throw err;
      } finally {
        setEnCours((ids) => ids.filter((x) => x !== dossier.id));
      }
    },
    [rafraichirDossier, remplacer, synchroniserAcces],
  );

  const actionEnCours = useCallback((id: number) => enCours.includes(id), [enCours]);
  const parId = useCallback((id: number) => dossiers.find((d) => d.id === id), [dossiers]);

  const filtrer = useCallback(
    (role: Role) =>
      dossiers
        .filter((d) => accepte(filtre, d, role) && correspond(d, recherche))
        .sort((a, b) => {
          // d'abord ceux qui attendent mon action, puis les plus récents
          const ma = estAMonTour(a.statut, role) ? 0 : 1;
          const mb = estAMonTour(b.statut, role) ? 0 : 1;
          if (ma !== mb) return ma - mb;
          return horodatage(derniereActivite(b)) - horodatage(derniereActivite(a));
        }),
    [dossiers, filtre, recherche],
  );

  const compter = useCallback(
    (f: FiltreDossier, role: Role) => dossiers.filter((d) => accepte(f, d, role)).length,
    [dossiers],
  );

  return (
    <Ctx.Provider
      value={{
        dossiers,
        chargement,
        dejaCharge,
        erreur,
        recherche,
        filtre,
        setRecherche,
        setFiltre,
        charger,
        rafraichirDossier,
        creer,
        supprimer,
        demanderDepart,
        executer,
        actionEnCours,
        parId,
        filtrer,
        compter,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useDossiers() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDossiers doit être utilisé dans <DossiersProvider>');
  return c;
}
