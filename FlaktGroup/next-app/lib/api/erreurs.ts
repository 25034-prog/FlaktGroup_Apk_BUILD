export type TypeErreur =
  | 'reseau'
  | 'timeout'
  | 'validation'
  | 'introuvable'
  | 'conflit'
  | 'serveur'
  | 'format';

/** Erreur typée avec un message en français directement affichable. */
export class ApiError extends Error {
  type: TypeErreur;
  code?: string;
  status?: number;

  constructor(type: TypeErreur, message: string, code?: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.type = type;
    this.code = code;
    this.status = status;
  }

  get estTemporaire() {
    return this.type === 'reseau' || this.type === 'timeout' || this.type === 'serveur';
  }

  static reseau() {
    return new ApiError(
      'reseau',
      'Serveur injoignable. Vérifiez la connexion, que WAMP est démarré et les en-têtes CORS du PHP.',
    );
  }

  static timeout() {
    return new ApiError('timeout', 'Le serveur met trop de temps à répondre.');
  }

  static format(detail?: string) {
    return new ApiError(
      'format',
      `Réponse du serveur illisible (JSON attendu).${detail ? `\n${detail}` : ''}`,
    );
  }

  static validation(message: string) {
    return new ApiError('validation', message, 'VALIDATION', 400);
  }

  static transitionInvalide() {
    return new ApiError(
      'conflit',
      "Cette étape n'est plus possible : le dossier a été modifié entre-temps.",
      'TRANSITION_INVALIDE',
      409,
    );
  }

  /** Traduit un code HTTP + l'erreur métier renvoyée par le PHP. */
  static depuisHttp(status: number, code?: string | null, message?: string | null) {
    const c = code ?? undefined;
    if (c === 'TRANSITION_INVALIDE' || status === 409) {
      return new ApiError(
        'conflit',
        message ?? "Cette étape n'est plus possible : le dossier a été modifié entre-temps.",
        c ?? 'TRANSITION_INVALIDE',
        status,
      );
    }
    if (status === 401) {
      return new ApiError('validation', message ?? 'Session expirée : reconnectez-vous.', c ?? 'SESSION', status);
    }
    if (status === 404 || c === 'INTROUVABLE') {
      return new ApiError('introuvable', message ?? 'Dossier introuvable.', c, status);
    }
    if (status >= 500) {
      return new ApiError('serveur', message ?? 'Erreur du serveur. Réessayez dans un instant.', c, status);
    }
    return new ApiError('validation', message ?? 'Données refusées par le serveur.', c, status);
  }
}

export function versApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  return new ApiError('format', e instanceof Error ? e.message : String(e));
}
