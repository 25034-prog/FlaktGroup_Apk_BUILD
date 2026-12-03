'use strict';
/** Erreurs métier : traduites en messages lisibles par la couche HTTP. */

class ErreurMetier extends Error {
  /** @param {string} message  @param {number} status 400 | 403 | 404 | 409 */
  constructor(message, status = 409) {
    super(message);
    this.name = 'ErreurMetier';
    this.status = status;
  }
}

class ErreurValidation extends ErreurMetier {
  /** @param {Record<string,string>} erreurs  champ → message  @param {object} valeurs saisies */
  constructor(erreurs, valeurs = {}) {
    super('Le formulaire contient des erreurs.', 400);
    this.name = 'ErreurValidation';
    this.erreurs = erreurs;
    this.valeurs = valeurs;
  }
}

class ErreurIntrouvable extends ErreurMetier {
  constructor(message = 'Élément introuvable.') {
    super(message, 404);
    this.name = 'ErreurIntrouvable';
  }
}

module.exports = { ErreurMetier, ErreurValidation, ErreurIntrouvable };
