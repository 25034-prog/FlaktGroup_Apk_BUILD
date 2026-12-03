import { config } from '../config';
import { HttpApi } from './http';
import { MockApi } from './mock';
import type { ApiService } from './service';

export { ApiError, versApiError } from './erreurs';
export type { ApiService } from './service';

/** Instance unique utilisée par toute l'application. */
export const api: ApiService = config.useMock ? new MockApi() : new HttpApi();

/** Remet les données de démo d'origine (mode démo uniquement). */
export function reinitialiserDemo() {
  if (api instanceof MockApi) api.reinitialiser();
}
