'use strict';
/** Vue : aide, légende des statuts et règles du parcours. */
const { html } = require('../../core/html');
const { badge, badgeStatut } = require('../../core/composants');
const { STATUTS, STATUTS_LIGNE, STATUTS_INVESTISSEMENT, TRANSITIONS } = require('../../domain/statuts');
const { ROLES } = require('../../domain/referentiels');
const { libellesRoles } = require('../../profil/utilisateurs');

function vueAide() {
  return html`
  <div class="titre-page"><div>
    <h1>Aide et légende</h1>
    <p class="sous-titre">Comment fonctionne le parcours d’arrivée (Tâche 1) et comment lire les indicateurs.</p>
  </div></div>

  <section class="carte" aria-labelledby="aide-parcours">
    <h2 id="aide-parcours">Le parcours en 5 étapes</h2>
    <ol class="liste-aide">
      <li><strong>RH</strong> crée la demande de compte (collaborateur, pays, fuseau, langue, date d’arrivée, kit matériel).</li>
      <li><strong>IT</strong> prend en charge et vérifie chaque équipement. S’il faut acheter, l’IT crée une <strong>demande d’investissement</strong> : le dossier passe automatiquement <em>en pause</em>.</li>
      <li>Une fois tout le matériel résolu, l’<strong>IT crée le compte</strong> (identifiant + adresse @flaktgroup.com) puis confirme l’envoi des accès.</li>
      <li>Le jour de l’arrivée (ou après), le compte est <strong>activé</strong>.</li>
      <li><strong>RH</strong> clôture le dossier. Une annulation reste possible tant que le compte n’est pas actif.</li>
    </ol>
  </section>

  <section class="carte" aria-labelledby="aide-statuts">
    <h2 id="aide-statuts">Statuts du dossier</h2>
    <div class="table-conteneur"><table class="table">
      <thead><tr><th scope="col">Statut</th><th scope="col">Signification</th><th scope="col">Sous-étapes</th><th scope="col">Délai prévu</th></tr></thead>
      <tbody>${Object.entries(STATUTS).map(([c, s]) => html`<tr>
        <td>${badgeStatut(c)}</td><td>${s.description}</td>
        <td><ul class="liste-simple">${Object.values(s.sousEtapes).map((x) => html`<li>${x}</li>`)}</ul></td>
        <td>${s.sla != null ? `${s.sla} j. ouvré(s)` : '—'}</td></tr>`)}</tbody>
    </table></div>
  </section>

  <section class="carte" aria-labelledby="aide-actions">
    <h2 id="aide-actions">Qui peut faire quoi ?</h2>
    <div class="table-conteneur"><table class="table">
      <thead><tr><th scope="col">Action</th><th scope="col">Depuis</th><th scope="col">Profils autorisés</th></tr></thead>
      <tbody>${Object.values(TRANSITIONS).map((t) => html`<tr><td><span aria-hidden="true">${t.icone}</span> ${t.libelle}</td><td>${t.de.map((s) => STATUTS[s].libelle).join(', ')}</td><td>${libellesRoles(t.roles)}</td></tr>`)}</tbody>
    </table></div>
    <p>Un bouton indisponible reste visible et affiche toujours la raison <span aria-hidden="true">🔒</span> juste en dessous.</p>
    <ul class="liste-simple">${Object.values(ROLES).map((r) => html`<li><span aria-hidden="true">${r.icone}</span> ${r.libelle}</li>`)}</ul>
  </section>

  <section class="carte" aria-labelledby="aide-indicateurs">
    <h2 id="aide-indicateurs">Délais et indicateurs</h2>
    <p>Les délais sont comptés en <strong>jours ouvrés</strong> (du lundi au vendredi, sans calendrier de jours fériés), dans le fuseau horaire du collaborateur.</p>
    <ul class="liste-legende">
      <li>${badge({ ton: 'success', icone: '✔️', libelle: 'Dans les délais' })} l’étape respecte le délai prévu.</li>
      <li>${badge({ ton: 'danger', icone: '⚠️', libelle: 'En retard' })} le délai prévu pour l’étape est dépassé.</li>
      <li>${badge({ ton: 'warning', icone: '⏰', libelle: 'À risque' })} l’arrivée est dans 2 j. ouvrés ou moins et le compte n’est pas créé.</li>
    </ul>
    <p><strong>Relances :</strong> une relance au plus par jour ouvré et par dossier ; réponse attendue sous 2 jours ouvrés.</p>
  </section>

  <section class="carte" aria-labelledby="aide-materiel">
    <h2 id="aide-materiel">Statuts du matériel et des investissements</h2>
    <ul class="liste-legende">${Object.values(STATUTS_LIGNE).map((s) => html`<li>${badge(s)} ${s.bloquant ? 'bloque la création du compte' : 'résolu'}</li>`)}</ul>
    <ul class="liste-legende">${Object.values(STATUTS_INVESTISSEMENT).map((s) => html`<li>${badge(s)}</li>`)}</ul>
  </section>

  <section class="carte" aria-labelledby="aide-clavier">
    <h2 id="aide-clavier">Clavier et accessibilité</h2>
    <ul class="liste-simple">
      <li><kbd>/</kbd> : aller à la recherche du tableau de bord.</li>
      <li><kbd>n</kbd> : nouvelle demande · <kbd>?</kbd> : cette page d’aide.</li>
      <li><kbd>Tab</kbd> / <kbd>Maj</kbd>+<kbd>Tab</kbd> : parcourir ; <kbd>Entrée</kbd> ou <kbd>Espace</kbd> : ouvrir un volet « … ».</li>
      <li><kbd>Échap</kbd> : fermer un message ou replier le volet ouvert.</li>
      <li>Chaque état est décrit par un texte et une icône, jamais par la couleur seule.</li>
    </ul>
  </section>`;
}

module.exports = { vueAide };
