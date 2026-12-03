'use strict';
/** Routeur minimal : motifs du type /tache1/dossiers/:id. */
class Routeur {
  constructor() { this.routes = []; }

  ajouter(methode, motif, gestionnaire) {
    const noms = [];
    const re = new RegExp(`^${motif.replace(/\/:([a-zA-Z]+)/g, (_, n) => { noms.push(n); return '/([^/]+)'; })}/?$`);
    this.routes.push({ methode, re, noms, gestionnaire, motif });
    return this;
  }

  get(m, g) { return this.ajouter('GET', m, g); }
  post(m, g) { return this.ajouter('POST', m, g); }

  /** → { gestionnaire, params } | { methodeInterdite: true, permises } | null */
  trouver(methode, chemin) {
    const permises = [];
    for (const r of this.routes) {
      const m = r.re.exec(chemin);
      if (!m) continue;
      if (r.methode === methode || (methode === 'HEAD' && r.methode === 'GET')) {
        const params = Object.fromEntries(r.noms.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
        return { gestionnaire: r.gestionnaire, params };
      }
      permises.push(r.methode);
    }
    return permises.length ? { methodeInterdite: true, permises } : null;
  }
}

module.exports = { Routeur };
