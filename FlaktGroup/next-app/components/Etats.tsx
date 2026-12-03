import type { ApiError } from '@/lib/api';
import type { IconeNom } from '@/lib/icones';
import { Icone } from './Icone';

export function Chargement({ texte = 'Chargement…' }: { texte?: string }) {
  return (
    <div className="centre">
      <div className="spinner" aria-hidden />
      <p className="muted">{texte}</p>
    </div>
  );
}

export function ErrorView({ erreur, onRetry }: { erreur: ApiError; onRetry?: () => void }) {
  const horsLigne = erreur.type === 'reseau' || erreur.type === 'timeout';
  return (
    <div className="centre">
      <span className="etat-icone etat-icone-erreur">
        <Icone nom={horsLigne ? 'alerte' : 'info'} taille={26} />
      </span>
      <p className="erreur-texte">{erreur.message}</p>
      {onRetry && (
        <button className="btn btn-secondaire" onClick={onRetry}>
          <Icone nom="actualiser" taille={16} /> Réessayer
        </button>
      )}
    </div>
  );
}

export function ErrorBanner({ erreur, onRetry }: { erreur: ApiError; onRetry?: () => void }) {
  return (
    <div className="bandeau-erreur" role="alert">
      <Icone nom="alerte" taille={18} />
      <span>{erreur.message}</span>
      {onRetry && (
        <button className="btn btn-lien" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icone = 'boite',
  titre,
  message,
}: {
  icone?: IconeNom;
  titre: string;
  message?: string;
}) {
  return (
    <div className="centre">
      <span className="etat-icone">
        <Icone nom={icone} taille={26} />
      </span>
      <p className="titre-moyen">{titre}</p>
      {message && <p className="muted">{message}</p>}
    </div>
  );
}

export function BarreChargement() {
  return <div className="barre-chargement" aria-hidden />;
}
