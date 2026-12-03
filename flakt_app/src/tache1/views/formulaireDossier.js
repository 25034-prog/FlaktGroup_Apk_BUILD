'use strict';
/** Vue : formulaire de demande de création de compte (création et modification). */
const { html, attr } = require('../../core/html');
const { champ, zoneTexte, liste, resumeErreurs } = require('../../core/composants');
const { PAYS, LANGUES, FUSEAUX, TYPES_MATERIEL, KIT_PAR_DEFAUT, decalageUtc, heureLocale } = require('../../domain/referentiels');

const LIBELLES = {
  prenom: 'Prénom', nom: 'Nom', email_perso: 'E-mail personnel', poste: 'Poste', departement: 'Département', site: 'Site',
  pays_code: 'Pays', fuseau: 'Fuseau horaire', langue: 'Langue', date_arrivee: 'Date d’arrivée', priorite: 'Priorité',
  manager_id: 'Manager', commentaire: 'Commentaire', kit: 'Matériel',
};

function vueFormulaireDossier({ mode, dossier = null, valeurs = {}, erreurs = {}, managers, jourMin }) {
  const v = { priorite: 'NORMALE', kit: KIT_PAR_DEFAUT, ...valeurs };
  const kit = [].concat(v.kit || []);
  const creation = mode === 'creation';
  const action = creation ? '/tache1/dossiers' : `/tache1/dossiers/${dossier.id}/modifier`;
  const fuseauCourant = v.fuseau || (PAYS.find((p) => p.code === v.pays_code)?.fuseau ?? '');

  return html`
  <div class="titre-page">
    <div>
      <h1>${creation ? 'Nouvelle demande de création de compte' : `Modifier la demande ${dossier.reference}`}</h1>
      <p class="sous-titre">Les champs marqués <span class="requis" aria-hidden="true">*</span> sont obligatoires. Le fuseau horaire et la langue se remplissent automatiquement selon le pays.</p>
    </div>
  </div>

  <form class="formulaire carte" method="post" action="${action}" novalidate data-valider data-libelles="${JSON.stringify(LIBELLES)}">
    ${resumeErreurs(erreurs, LIBELLES)}

    <fieldset>
      <legend><span aria-hidden="true">👤</span> Collaborateur arrivant</legend>
      <div class="grille-2">
        ${champ({ nom: 'prenom', libelle: 'Prénom', valeur: v.prenom, requis: true, erreur: erreurs.prenom, attrs: { autocomplete: 'off', maxlength: 60, 'data-motif': "^[\\p{L}][\\p{L}\\p{M} '’-]*$", 'data-message-motif': 'Lettres, espaces, apostrophes ou tirets uniquement.' } })}
        ${champ({ nom: 'nom', libelle: 'Nom', valeur: v.nom, requis: true, erreur: erreurs.nom, attrs: { autocomplete: 'off', maxlength: 60, 'data-motif': "^[\\p{L}][\\p{L}\\p{M} '’-]*$", 'data-message-motif': 'Lettres, espaces, apostrophes ou tirets uniquement.' } })}
        ${champ({ nom: 'email_perso', libelle: 'E-mail personnel', type: 'email', valeur: v.email_perso, aide: 'Facultatif : utilisé pour transmettre les accès avant l’arrivée.', erreur: erreurs.email_perso, attrs: { autocomplete: 'off' } })}
        ${champ({ nom: 'poste', libelle: 'Poste', valeur: v.poste, requis: true, erreur: erreurs.poste, attrs: { maxlength: 80 } })}
        ${champ({ nom: 'departement', libelle: 'Département', valeur: v.departement, requis: true, erreur: erreurs.departement, attrs: { maxlength: 80, list: 'departements' } })}
        ${champ({ nom: 'site', libelle: 'Site de rattachement', valeur: v.site, requis: true, erreur: erreurs.site, attrs: { maxlength: 80 } })}
      </div>
      <datalist id="departements">
        ${['R&D', 'Production', 'Ventes', 'Service', 'Achats', 'Finance', 'Marketing', 'Qualité', 'Digital', 'Ressources humaines'].map((d) => html`<option value="${d}"></option>`)}
      </datalist>
    </fieldset>

    <fieldset>
      <legend><span aria-hidden="true">🌍</span> Pays, fuseau horaire et langue</legend>
      <div class="grille-3">
        ${liste({
    nom: 'pays_code', libelle: 'Pays', requis: true, valeur: v.pays_code, erreur: erreurs.pays_code, vide: '— Choisir un pays —',
    options: PAYS.map((p) => ({ valeur: p.code, libelle: `${p.drapeau} ${p.nom}`, data: { fuseau: p.fuseau, langue: p.langue } })),
    attrs: { 'data-pays': true },
  })}
        ${liste({
    nom: 'fuseau', libelle: 'Fuseau horaire', requis: true, valeur: fuseauCourant, erreur: erreurs.fuseau, vide: '— Selon le pays —',
    options: FUSEAUX.map((f) => ({ valeur: f, libelle: `${f} (${decalageUtc(f)})`, data: { heure: heureLocale(f) } })),
    aide: 'Proposé automatiquement, modifiable.',
  })}
        ${liste({
    nom: 'langue', libelle: 'Langue de travail', requis: true, valeur: v.langue, erreur: erreurs.langue, vide: '— Selon le pays —',
    options: Object.entries(LANGUES).map(([c, l]) => ({ valeur: c, libelle: l })),
    aide: 'Langue des messages d’accueil et des accès.',
  })}
      </div>
      <p class="apercu-local" data-apercu-local aria-live="polite"></p>
    </fieldset>

    <fieldset>
      <legend><span aria-hidden="true">📅</span> Arrivée et organisation</legend>
      <div class="grille-3">
        ${champ({ nom: 'date_arrivee', libelle: 'Date d’arrivée', type: 'date', valeur: v.date_arrivee, requis: true, erreur: erreurs.date_arrivee, aide: 'Un jour ouvré (lundi–vendredi), à partir d’aujourd’hui.', attrs: { min: creation ? jourMin : null, 'data-jour-ouvre': true } })}
        ${liste({ nom: 'manager_id', libelle: 'Manager (valideur)', valeur: v.manager_id, erreur: erreurs.manager_id, vide: '— Aucun —', options: managers.map((m) => ({ valeur: m.id, libelle: `${m.nom} (${m.roleLibelle})` })), aide: 'Il validera les éventuelles demandes d’investissement.' })}
        ${liste({ nom: 'priorite', libelle: 'Priorité', valeur: v.priorite, requis: true, erreur: erreurs.priorite, options: [{ valeur: 'NORMALE', libelle: 'Normale' }, { valeur: 'HAUTE', libelle: '🔺 Haute' }] })}
      </div>
      ${zoneTexte({ nom: 'commentaire', libelle: 'Commentaire pour le service IT', valeur: v.commentaire, erreur: erreurs.commentaire, aide: 'Facultatif, 500 caractères maximum.', attrs: { maxlength: 500, 'data-compteur': true } })}
    </fieldset>

    ${creation ? html`<fieldset class="${erreurs.kit ? 'champ--erreur' : ''}" aria-describedby="kit-aide${erreurs.kit ? ' kit-erreur' : ''}" data-groupe-requis="kit" id="kit">
      <legend><span aria-hidden="true">💻</span> Matériel demandé <span class="requis" aria-hidden="true">*</span><span class="sr-only"> (au moins un)</span></legend>
      <p class="champ__aide" id="kit-aide">Kit standard pré-coché. Le service informatique vérifiera chaque équipement et pourra l’ajuster.</p>
      <ul class="cases">
        ${Object.entries(TYPES_MATERIEL).filter(([c]) => c !== 'AUTRE').map(([c, t]) => html`<li class="champ--case">
          <input type="checkbox" id="kit-${c}" name="kit" value="${c}"${attr('checked', kit.includes(c))}>
          <label for="kit-${c}">${t.libelle} <span class="discret">(~${t.cout} €)</span></label>
        </li>`)}
      </ul>
      <p class="champ__erreur" id="kit-erreur"${attr('hidden', !erreurs.kit)}><span aria-hidden="true">⛔</span> <span data-texte-erreur>${erreurs.kit || ''}</span></p>
    </fieldset>` : ''}

    <div class="formulaire__actions">
      <button type="submit" class="btn btn--primaire"><span aria-hidden="true">${creation ? '📨' : '💾'}</span> ${creation ? 'Envoyer la demande au service IT' : 'Enregistrer les modifications'}</button>
      <a class="btn btn--lien" href="${creation ? '/tache1' : `/tache1/dossiers/${dossier.id}`}">Annuler</a>
    </div>
  </form>`;
}

module.exports = { vueFormulaireDossier, LIBELLES };
