// Jeton de session renvoyé par l'API après connexion (mode base de données).
const CLE = 'flakt_jeton_v1';

export function lireJeton(): string | null {
  try {
    return window.localStorage.getItem(CLE);
  } catch {
    return null;
  }
}

export function ecrireJeton(jeton: string | null) {
  try {
    if (jeton) window.localStorage.setItem(CLE, jeton);
    else window.localStorage.removeItem(CLE);
  } catch {
    /* stockage indisponible */
  }
}
