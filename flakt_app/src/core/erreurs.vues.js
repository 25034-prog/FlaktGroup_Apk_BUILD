'use strict';
/** Pages d'erreur (404, 405, 500…) avec liens de retour : jamais d'impasse. */
const { html } = require('./html');

function vueErreur({ status, titre, message }) {
  const icone = status === 404 ? '🧭' : status === 403 ? '🔒' : status >= 500 ? '🛠️' : '⚠️';
  return html`<section class="carte page-erreur" aria-labelledby="titre-erreur">
    <p class="page-erreur__icone" aria-hidden="true">${icone}</p>
    <h1 id="titre-erreur">${titre} <span class="discret">(erreur ${status})</span></h1>
    <p>${message}</p>
    <p class="page-erreur__liens">
      <a class="btn btn--primaire" href="/tache1"><span aria-hidden="true">📋</span> Tableau de bord</a>
      <a class="btn btn--secondaire" href="/tache1/aide"><span aria-hidden="true">❓</span> Aide</a>
    </p>
  </section>`;
}

module.exports = { vueErreur };
