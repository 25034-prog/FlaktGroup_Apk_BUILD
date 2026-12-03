'use strict';
/**
 * Composants d'interface partagés (gabarit de page, badges, boutons, champs).
 * Règles d'accessibilité appliquées partout :
 *  - un état = icône + texte explicite (jamais la couleur seule) ;
 *  - un bouton indisponible reste focalisable (aria-disabled) et affiche
 *    toujours la raison, reliée par aria-describedby ;
 *  - chaque champ a un libellé, son aide et son erreur reliées au champ.
 */
const { html, brut, attr } = require('./html');
const { STATUTS, libelleSousEtape } = require('../domain/statuts');

const NAVIGATION = [
  { href: '/tache1', libelle: 'Tableau de bord', icone: '📋', cle: 'tableau' },
  { href: '/tache1/dossiers/nouveau', libelle: 'Nouvelle demande', icone: '➕', cle: 'nouveau' },
  { href: '/tache1/investissements', libelle: 'Investissements', icone: '💶', cle: 'investissements' },
  { href: '/tache1/aide', libelle: 'Aide', icone: '❓', cle: 'aide' },
];

function page({ titre, utilisateur, flash, contenu, actif = '', filAriane = [] }) {
  return html`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${titre} · FläktGroup Onboarding</title>
  <link rel="stylesheet" href="/static/css/app.css">
  <link rel="icon" href="/static/favicon.svg" type="image/svg+xml">
  <script src="/static/js/app.js" defer></script>
</head>
<body>
  <a class="lien-evitement" href="#contenu">Aller au contenu principal</a>
  <header class="entete">
    <div class="entete__interne">
      <a class="marque" href="/tache1" aria-label="FläktGroup Onboarding, retour au tableau de bord">
        <span class="marque__logo" aria-hidden="true">F</span>
        <span class="marque__texte"><strong>FläktGroup</strong> <span>Parcours d’arrivée</span></span>
      </a>
      <nav class="nav" aria-label="Navigation principale">
        <ul>
          ${NAVIGATION.map((n) => html`<li><a href="${n.href}" class="nav__lien"${n.cle === actif ? brut(' aria-current="page"') : ''}><span aria-hidden="true">${n.icone}</span> ${n.libelle}</a></li>`)}
        </ul>
      </nav>
      ${utilisateur ? html`<a class="profil-puce" href="/profil" title="Mon profil et changement de profil">
        <span class="profil-puce__icone" aria-hidden="true">${utilisateur.roleIcone}</span>
        <span><strong>${utilisateur.nom}</strong><small>${utilisateur.roleLibelle}</small></span>
      </a>` : ''}
    </div>
  </header>
  <main id="contenu" class="principal" tabindex="-1">
    ${filAriane.length ? html`<nav class="ariane" aria-label="Fil d’Ariane"><ol>
      ${filAriane.map((f, i) => (i === filAriane.length - 1
    ? html`<li><span aria-current="page">${f.libelle}</span></li>`
    : html`<li><a href="${f.href}">${f.libelle}</a></li>`))}
    </ol></nav>` : ''}
    <div id="annonces" class="sr-only" aria-live="polite" aria-atomic="true"></div>
    ${flash ? messageFlash(flash) : ''}
    ${contenu}
  </main>
  <footer class="pied">
    <p>FläktGroup · Défi « Jour 1 → Dernier jour » · Tâche 1 : demande de compte, matériel, pauses &amp; investissements, création du compte.</p>
    <p>Raccourcis : <kbd>/</kbd> rechercher · <kbd>n</kbd> nouvelle demande · <kbd>?</kbd> aide</p>
  </footer>
</body>
</html>`;
}

const ICONES_FLASH = { succes: '✅', erreur: '⛔', info: 'ℹ️', avertissement: '⚠️' };
const TITRES_FLASH = { succes: 'Succès', erreur: 'Action impossible', info: 'Information', avertissement: 'Attention' };

function messageFlash({ type, message }) {
  const role = type === 'erreur' ? 'alert' : 'status';
  return html`<div class="alerte alerte--${type}" role="${role}" tabindex="-1" data-focus-auto>
    <span class="alerte__icone" aria-hidden="true">${ICONES_FLASH[type] || 'ℹ️'}</span>
    <p><strong>${TITRES_FLASH[type] || 'Information'} :</strong> ${message}</p>
    <button type="button" class="alerte__fermer" data-fermer aria-label="Fermer ce message">×</button>
  </div>`;
}

function badge({ ton = 'neutral', icone, libelle, detail = '', classe = '' }) {
  return html`<span class="badge badge--${ton} ${classe}"><span class="badge__icone" aria-hidden="true">${icone}</span><span class="badge__texte">${libelle}${detail ? html`<span class="badge__detail"> · ${detail}</span>` : ''}</span></span>`;
}

function badgeStatut(statut, sousEtape = null) {
  const s = STATUTS[statut];
  return badge({ ton: s.ton, icone: s.icone, libelle: s.libelle, detail: sousEtape ? libelleSousEtape(statut, sousEtape) : '' });
}

/**
 * Bouton (dans un formulaire) qui, s'il est indisponible, reste focalisable
 * et explique pourquoi.
 */
function bouton({ id, libelle, icone = '', autorise = true, raison = '', variante = 'primaire', type = 'submit', nom, valeur, confirmation, petit = false }) {
  const classes = `btn btn--${variante}${petit ? ' btn--petit' : ''}`;
  const contenu = html`${icone ? html`<span aria-hidden="true">${icone}</span> ` : ''}${libelle}`;
  if (autorise) {
    return html`<button type="${type}" class="${classes}"${nom ? html` name="${nom}" value="${valeur}"` : ''}${confirmation ? html` data-confirmation="${confirmation}"` : ''}>${contenu}</button>`;
  }
  const idRaison = `raison-${id}`;
  return html`<span class="action-bloquee">
    <button type="button" class="${classes}" aria-disabled="true" aria-describedby="${idRaison}" data-raison="${raison}">${contenu}</button>
    <span class="raison" id="${idRaison}"><span aria-hidden="true">🔒</span> <span class="sr-only">Indisponible : </span>${raison}</span>
  </span>`;
}

/** Raison affichée quand toute une zone d'actions est indisponible. */
function zoneBloquee(raison) {
  return html`<p class="raison raison--bloc"><span aria-hidden="true">🔒</span> ${raison}</p>`;
}

function idsDescription(nom, aide, erreur) {
  return [aide ? `${nom}-aide` : '', erreur ? `${nom}-erreur` : ''].filter(Boolean).join(' ');
}

function enveloppeChamp({ nom, libelle, requis, aide, erreur, controle, classe = '' }) {
  return html`<div class="champ ${classe}${erreur ? ' champ--erreur' : ''}">
    <label for="${nom}">${libelle}${requis ? html` <span class="requis" aria-hidden="true">*</span><span class="sr-only"> (obligatoire)</span>` : ''}</label>
    ${aide ? html`<p class="champ__aide" id="${nom}-aide">${aide}</p>` : ''}
    ${controle}
    <p class="champ__erreur" id="${nom}-erreur"${erreur ? '' : brut(' hidden')}><span aria-hidden="true">⛔</span> <span data-texte-erreur>${erreur || ''}</span></p>
  </div>`;
}

function champ({ nom, name = null, libelle, type = 'text', valeur = '', requis = false, aide = '', erreur = '', attrs = {}, classe = '' }) {
  const desc = idsDescription(nom, aide, erreur);
  const extra = Object.entries(attrs).map(([k, v]) => (v === true ? html` ${k}` : v === false || v == null ? '' : html` ${k}="${v}"`));
  const controle = html`<input id="${nom}" name="${name || nom}" type="${type}" value="${valeur ?? ''}"${attr('required', requis)}${desc ? html` aria-describedby="${desc}"` : ''}${erreur ? brut(' aria-invalid="true"') : ''}${extra}>`;
  return enveloppeChamp({ nom, libelle, requis, aide, erreur, controle, classe });
}

function zoneTexte({ nom, name = null, libelle, valeur = '', requis = false, aide = '', erreur = '', attrs = {}, classe = '' }) {
  const desc = idsDescription(nom, aide, erreur);
  const extra = Object.entries(attrs).map(([k, v]) => (v === true ? html` ${k}` : v == null || v === false ? '' : html` ${k}="${v}"`));
  const controle = html`<textarea id="${nom}" name="${name || nom}" rows="3"${attr('required', requis)}${desc ? html` aria-describedby="${desc}"` : ''}${erreur ? brut(' aria-invalid="true"') : ''}${extra}>${valeur ?? ''}</textarea>`;
  return enveloppeChamp({ nom, libelle, requis, aide, erreur, controle, classe });
}

/** options : [{ valeur, libelle, data: {cle: val} }] */
function liste({ nom, name = null, libelle, options, valeur = '', requis = false, aide = '', erreur = '', vide = null, attrs = {}, classe = '' }) {
  const desc = idsDescription(nom, aide, erreur);
  const extra = Object.entries(attrs).map(([k, v]) => (v === true ? html` ${k}` : v == null || v === false ? '' : html` ${k}="${v}"`));
  const controle = html`<select id="${nom}" name="${name || nom}"${attr('required', requis)}${desc ? html` aria-describedby="${desc}"` : ''}${erreur ? brut(' aria-invalid="true"') : ''}${extra}>
    ${vide !== null ? html`<option value="">${vide}</option>` : ''}
    ${options.map((o) => html`<option value="${o.valeur}"${attr('selected', String(o.valeur) === String(valeur ?? ''))}${Object.entries(o.data || {}).map(([k, v]) => html` data-${k}="${v}"`)}>${o.libelle}</option>`)}
  </select>`;
  return enveloppeChamp({ nom, libelle, requis, aide, erreur, controle, classe });
}

/** Résumé des erreurs en tête de formulaire, avec liens vers chaque champ. */
function resumeErreurs(erreurs, libelles = {}) {
  const entrees = Object.entries(erreurs || {});
  if (!entrees.length) return html`<div class="resume-erreurs" data-resume-erreurs hidden tabindex="-1" role="alert"></div>`;
  return html`<div class="resume-erreurs" data-resume-erreurs tabindex="-1" role="alert" data-focus-auto>
    <h2><span aria-hidden="true">⛔</span> ${entrees.length} erreur(s) à corriger</h2>
    <ul>${entrees.map(([k, m]) => html`<li><a href="#${k}">${libelles[k] ? `${libelles[k]} : ` : ''}${m}</a></li>`)}</ul>
  </div>`;
}

module.exports = { page, messageFlash, badge, badgeStatut, bouton, zoneBloquee, champ, zoneTexte, liste, resumeErreurs, NAVIGATION };
