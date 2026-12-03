'use strict';
/** Vue : profil de l'utilisateur courant + changement de profil (démo). */
const { html, attr } = require('../../core/html');
const { badge, liste, resumeErreurs } = require('../../core/composants');
const { FUSEAUX, LANGUES, ROLES, decalageUtc, heureLocale, trouverPays } = require('../../domain/referentiels');

function vueProfil({ utilisateur, utilisateurs, erreurs = {}, valeurs = {}, retour = '/tache1' }) {
  const pays = trouverPays(utilisateur.pays_code);
  return html`
  <div class="titre-page"><div>
    <h1>Mon profil</h1>
    <p class="sous-titre">Le profil détermine les actions disponibles. En démonstration, vous pouvez changer de profil librement.</p>
  </div></div>
  <div class="grille-2">
    <section class="carte" aria-labelledby="titre-moi">
      <h2 id="titre-moi"><span aria-hidden="true">${utilisateur.roleIcone}</span> ${utilisateur.nom}</h2>
      <p>${badge({ ton: 'accent', icone: utilisateur.roleIcone, libelle: utilisateur.roleLibelle })}</p>
      <dl class="infos infos--compactes">
        <div><dt>E-mail</dt><dd>${utilisateur.email}</dd></div>
        <div><dt>Pays</dt><dd>${pays ? html`<span aria-hidden="true">${pays.drapeau}</span> ${pays.nom}` : '—'}</dd></div>
        <div><dt>Fuseau d’affichage</dt><dd>${utilisateur.fuseau} (${decalageUtc(utilisateur.fuseau)}) · il est ${heureLocale(utilisateur.fuseau)}</dd></div>
        <div><dt>Langue</dt><dd>${LANGUES[utilisateur.langue] || utilisateur.langue}</dd></div>
      </dl>
      <h3>Préférences</h3>
      <form method="post" action="/profil/preferences" novalidate data-valider>
        ${resumeErreurs(erreurs, { fuseau: 'Fuseau', langue: 'Langue' })}
        ${liste({ nom: 'fuseau', libelle: 'Fuseau horaire d’affichage', requis: true, valeur: valeurs.fuseau || utilisateur.fuseau, erreur: erreurs.fuseau, options: FUSEAUX.map((f) => ({ valeur: f, libelle: `${f} (${decalageUtc(f)})` })), aide: 'Utilisé pour afficher les heures de l’historique.' })}
        ${liste({ nom: 'langue', libelle: 'Langue préférée', requis: true, valeur: valeurs.langue || utilisateur.langue, erreur: erreurs.langue, options: Object.entries(LANGUES).map(([c, l]) => ({ valeur: c, libelle: l })), aide: 'L’interface est actuellement disponible en français uniquement.' })}
        <div class="formulaire__actions"><button type="submit" class="btn btn--primaire"><span aria-hidden="true">💾</span> Enregistrer mes préférences</button></div>
      </form>
    </section>

    <section class="carte" aria-labelledby="titre-changer">
      <h2 id="titre-changer"><span aria-hidden="true">🔄</span> Changer de profil (démonstration)</h2>
      <p>Choisissez un acteur pour tester le parcours : RH crée, IT vérifie et crée le compte, le manager valide les investissements.</p>
      <form method="post" action="/profil/changer">
        <input type="hidden" name="retour" value="${retour}">
        <fieldset>
          <legend class="sr-only">Profil à utiliser</legend>
          <ul class="choix-profils">
            ${utilisateurs.map((u) => html`<li>
              <input type="radio" id="profil-${u.id}" name="utilisateur_id" value="${u.id}"${attr('checked', u.id === utilisateur.id)}>
              <label for="profil-${u.id}">
                <span class="choix-profils__icone" aria-hidden="true">${ROLES[u.role].icone}</span>
                <span><strong>${u.nom}</strong><br><span class="discret">${u.roleLibelle} · ${u.fuseau}</span></span>
                ${u.id === utilisateur.id ? html`<span class="badge badge--success badge--mini"><span aria-hidden="true">✔️</span> Actuel</span>` : ''}
              </label>
            </li>`)}
          </ul>
        </fieldset>
        <div class="formulaire__actions"><button type="submit" class="btn btn--primaire"><span aria-hidden="true">🔄</span> Utiliser ce profil</button></div>
      </form>
    </section>
  </div>`;
}

module.exports = { vueProfil };
