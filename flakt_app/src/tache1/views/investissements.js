'use strict';
/** Vue : liste des demandes d'investissement émises par la Tâche 1. */
const { html, attr } = require('../../core/html');
const { STATUTS_INVESTISSEMENT } = require('../../domain/statuts');
const { formaterMontant } = require('../../domain/investissements.service');
const { carteUneInvestissement } = require('./detail');

function vueInvestissements({ investissements, statut, droitDecision }) {
  const total = investissements.filter((i) => STATUTS_INVESTISSEMENT[i.statut].enAttente).reduce((s, i) => s + i.montant_estime, 0);
  return html`
  <div class="titre-page">
    <div>
      <h1>Demandes d’investissement</h1>
      <p class="sous-titre">Créées depuis la vérification du matériel. La validation complète et le suivi des commandes relèvent de la Tâche 2 ; une décision simplifiée est disponible ici pour tester le parcours.</p>
    </div>
  </div>
  <section class="carte" aria-labelledby="titre-liste-inv">
    <h2 id="titre-liste-inv">Demandes</h2>
    <form class="filtres" method="get" action="/tache1/investissements" data-soumission-auto>
      <div class="champ">
        <label for="statut-inv">Statut</label>
        <select id="statut-inv" name="statut">
          <option value="">Tous</option>
          ${Object.entries(STATUTS_INVESTISSEMENT).map(([c, s]) => html`<option value="${c}"${attr('selected', statut === c)}>${s.icone} ${s.libelle}</option>`)}
        </select>
      </div>
      <div class="filtres__actions"><button type="submit" class="btn btn--secondaire" data-sans-js>Filtrer</button></div>
    </form>
    <p class="compteur" aria-live="polite"><strong>${investissements.length}</strong> demande(s) · montant en attente de décision : <strong>${formaterMontant(total)}</strong></p>
    ${investissements.length === 0 ? html`<p class="vide"><span aria-hidden="true">📭</span> Aucune demande pour ce filtre.</p>`
    : html`<ul class="liste-inv">${investissements.map((i) => carteUneInvestissement(i, droitDecision, `/tache1/investissements${statut ? `?statut=${statut}` : ''}`))}</ul>`}
  </section>`;
}

module.exports = { vueInvestissements };
