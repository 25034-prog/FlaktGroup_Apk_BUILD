'use strict';
/** Vue : fiche détaillée d'un dossier d'arrivée. */
const { html, attr } = require('../../core/html');
const { badge, badgeStatut, bouton, zoneBloquee, champ, zoneTexte, liste } = require('../../core/composants');
const { STATUTS, STATUTS_LIGNE, STATUTS_INVESTISSEMENT, PAUSES_MANUELLES, libelleSousEtape } = require('../../domain/statuts');
const { ROLES, TYPES_MATERIEL, libelleEcart, formaterDate, formaterHorodatage, heureLocale, decalageUtc } = require('../../domain/referentiels');
const { CANAUX } = require('../../domain/relances.service');
const { formaterMontant } = require('../../domain/investissements.service');
const { DOMAINE_EMAIL } = require('../../domain/dossiers.service');

const ICONES_HISTO = { CREATION: '🆕', MODIFICATION: '✏️', TRANSITION: '🔀', MATERIEL: '💻', INVESTISSEMENT: '💶', RELANCE: '🔔', COMMENTAIRE: '💬' };
const LIBELLES_HISTO = { CREATION: 'Création', MODIFICATION: 'Modification', TRANSITION: 'Changement d’étape', MATERIEL: 'Matériel', INVESTISSEMENT: 'Investissement', RELANCE: 'Relance', COMMENTAIRE: 'Commentaire' };

// ---------------------------------------------------------------------------
function etapes(d) {
  const cible = d.statut === 'EN_PAUSE' ? (d.statut_avant_pause || 'VERIF_MATERIEL') : d.statut;
  const ordreCible = STATUTS[cible].ordre;
  const annule = d.statut === 'CLOTURE' && d.sous_etape === 'ANNULE';
  const parcours = ['DEMANDE_CREEE', 'VERIF_MATERIEL', 'COMPTE_CREE', 'ACTIF', 'CLOTURE'];
  return html`<nav class="carte carte--etapes" aria-label="Progression du dossier">
    <ol class="etapes">
      ${parcours.map((s, i) => {
    const info = STATUTS[s];
    let etat; let texte; let symbole;
    if (s === cible && d.statut === 'EN_PAUSE') { etat = 'pause'; texte = `en pause : ${libelleSousEtape('EN_PAUSE', d.sous_etape)}`; symbole = '⏸'; }
    else if (s === 'CLOTURE' && annule) { etat = 'annule'; texte = 'annulé'; symbole = '✖'; }
    else if (info.ordre < ordreCible || (s === cible && s === 'CLOTURE')) { etat = 'faite'; texte = 'terminée'; symbole = '✔'; }
    else if (s === cible) { etat = 'courante'; texte = `étape actuelle : ${libelleSousEtape(s, d.sous_etape)}`; symbole = '●'; }
    else { etat = 'avenir'; texte = 'à venir'; symbole = '○'; }
    return html`<li class="etape etape--${etat}"${s === cible ? html` aria-current="step"` : ''}>
          <span class="etape__pastille" aria-hidden="true">${symbole}</span>
          <span class="etape__texte"><span class="etape__num">Étape ${i + 1}</span> <strong>${info.libelle}</strong> <span class="etape__etat">(${texte})</span></span>
        </li>`;
  })}
    </ol>
  </nav>`;
}

// ---------------------------------------------------------------------------
function carteCollaborateur(d, droitModifier) {
  const lignes = [
    ['Poste', d.poste], ['Département', d.departement], ['Site', d.site],
    ['E-mail personnel', d.email_perso || '—'],
    ['Date d’arrivée', html`<time datetime="${d.date_arrivee}">${formaterDate(d.date_arrivee)}</time>`],
    ['Demandé par', `${d.demandeur_nom} (RH)`], ['Manager', d.manager_nom || '—'], ['Responsable IT', d.responsable_it_nom || 'Non pris en charge'],
  ];
  if (d.compte_identifiant) {
    lignes.push(['Identifiant', html`<code>${d.compte_identifiant}</code>`], ['Adresse professionnelle', d.compte_email]);
  }
  return html`<section class="carte" aria-labelledby="titre-collab">
    <div class="carte__entete">
      <h2 id="titre-collab"><span aria-hidden="true">👤</span> Collaborateur</h2>
      ${droitModifier.autorise
    ? html`<a class="btn btn--secondaire btn--petit" href="/tache1/dossiers/${d.id}/modifier"><span aria-hidden="true">✏️</span> Modifier la fiche</a>`
    : bouton({ id: 'modifier', libelle: 'Modifier la fiche', icone: '✏️', autorise: false, raison: droitModifier.raison, variante: 'secondaire', petit: true, type: 'button' })}
    </div>
    <dl class="infos">${lignes.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    ${d.commentaire ? html`<p class="note"><span aria-hidden="true">💬</span> <strong>Commentaire RH :</strong> ${d.commentaire}</p>` : ''}
  </section>`;
}

// ---------------------------------------------------------------------------
function carteMateriel(d, lignes, resume, droit) {
  const optionsStatut = Object.entries(STATUTS_LIGNE).map(([c, s]) => ({ valeur: c, libelle: `${s.icone} ${s.libelle}` }));
  return html`<section class="carte" id="materiel" aria-labelledby="titre-materiel">
    <div class="carte__entete">
      <h2 id="titre-materiel"><span aria-hidden="true">💻</span> Vérification du matériel</h2>
      ${resume.pret
    ? badge({ ton: 'success', icone: '✔️', libelle: `Matériel prêt (${resume.total}/${resume.total})` })
    : badge({ ton: 'warning', icone: '⏳', libelle: `${resume.total - resume.bloquantes.length}/${resume.total} équipement(s) résolu(s)` })}
    </div>
    ${droit.autorise ? '' : zoneBloquee(droit.raison)}
    ${lignes.length === 0 ? html`<p class="vide"><span aria-hidden="true">📭</span> Aucun équipement. Ajoutez-en au moins un.</p>` : html`
    <div class="table-conteneur">
      <table class="table table--materiel">
        <caption class="sr-only">Équipements du dossier et leur statut</caption>
        <thead><tr><th scope="col">Équipement</th><th scope="col">Qté</th><th scope="col">Coût estimé</th><th scope="col">Statut</th>${droit.autorise ? html`<th scope="col">Mettre à jour</th>` : ''}</tr></thead>
        <tbody>
        ${lignes.map((l) => {
    const s = STATUTS_LIGNE[l.statut];
    return html`<tr>
            <th scope="row" data-titre="Équipement">${l.libelle}
              ${l.commentaire ? html`<br><span class="discret"><span aria-hidden="true">💬</span> ${l.commentaire}</span>` : ''}
              ${l.investissement_reference ? html`<br><span class="discret"><span aria-hidden="true">💶</span> ${l.investissement_reference} (${STATUTS_INVESTISSEMENT[l.investissement_statut].libelle})</span>` : ''}
            </th>
            <td data-titre="Quantité">${l.quantite}</td>
            <td data-titre="Coût estimé">${l.cout_estime != null ? formaterMontant(l.cout_estime * l.quantite) : '—'}</td>
            <td data-titre="Statut">${badge({ ton: s.ton, icone: s.icone, libelle: s.libelle })}${s.bloquant ? html`<span class="sr-only"> (bloquant)</span>` : ''}</td>
            ${droit.autorise ? html`<td data-titre="Mettre à jour">
              ${l.verrou.autorise ? html`<form class="form-ligne" method="post" action="/tache1/dossiers/${d.id}/materiel/${l.id}">
                <label class="sr-only" for="statut-${l.id}">Nouveau statut pour ${l.libelle}</label>
                <select id="statut-${l.id}" name="statut">${optionsStatut.map((o) => html`<option value="${o.valeur}"${attr('selected', o.valeur === l.statut)}>${o.libelle}</option>`)}</select>
                <label class="sr-only" for="commentaire-${l.id}">Commentaire pour ${l.libelle}</label>
                <input id="commentaire-${l.id}" name="commentaire" type="text" maxlength="300" value="${l.commentaire || ''}" placeholder="N° d’inventaire, remarque…">
                <button type="submit" class="btn btn--secondaire btn--petit"><span aria-hidden="true">💾</span> Enregistrer<span class="sr-only"> ${l.libelle}</span></button>
              </form>
              ${l.investissement_id ? '' : html`<form method="post" action="/tache1/dossiers/${d.id}/materiel/${l.id}/supprimer" class="form-ligne">
                <button type="submit" class="btn btn--danger-discret btn--petit" data-confirmation="Retirer « ${l.libelle} » de ce dossier ?"><span aria-hidden="true">🗑️</span> Retirer<span class="sr-only"> ${l.libelle}</span></button>
              </form>`}` : zoneBloquee(l.verrou.raison)}
            </td>` : ''}
          </tr>`;
  })}
        </tbody>
      </table>
    </div>`}
    ${droit.autorise ? html`<details class="depliant">
      <summary><span aria-hidden="true">➕</span> Ajouter un équipement</summary>
      <form method="post" action="/tache1/dossiers/${d.id}/materiel" novalidate data-valider class="grille-3">
        ${liste({ nom: 'type', libelle: 'Type', requis: true, vide: '— Choisir —', options: Object.entries(TYPES_MATERIEL).map(([c, t]) => ({ valeur: c, libelle: t.libelle, data: { cout: t.cout } })), attrs: { 'data-type-materiel': true } })}
        ${champ({ nom: 'libelle', libelle: 'Libellé précis', aide: 'Facultatif (ex. « Écran 34" incurvé »).', attrs: { maxlength: 80 } })}
        ${champ({ nom: 'quantite', libelle: 'Quantité', type: 'number', valeur: 1, requis: true, attrs: { min: 1, max: 50, step: 1 } })}
        ${champ({ nom: 'cout_estime', libelle: 'Coût unitaire estimé (€)', type: 'number', aide: 'Prérempli selon le type.', attrs: { min: 0, max: 100000, step: 1 } })}
        ${champ({ nom: 'commentaire', libelle: 'Commentaire', attrs: { maxlength: 300 }, classe: 'grille__large' })}
        <div class="formulaire__actions grille__large"><button type="submit" class="btn btn--primaire"><span aria-hidden="true">➕</span> Ajouter l’équipement</button></div>
      </form>
    </details>` : ''}
  </section>`;
}

// ---------------------------------------------------------------------------
function carteInvestissements(d, invs, resume, droitDemande, droitDecision, retour) {
  return html`<section class="carte" id="investissements" aria-labelledby="titre-inv">
    <div class="carte__entete">
      <h2 id="titre-inv"><span aria-hidden="true">💶</span> Demandes d’investissement</h2>
    </div>
    ${invs.length === 0 ? html`<p class="discret">Aucune demande pour ce dossier.</p>` : html`<ul class="liste-inv">
      ${invs.map((i) => carteUneInvestissement(i, droitDecision, retour))}
    </ul>`}
    ${droitDemande.autorise ? html`<details class="depliant"${attr('open', resume.aCommander.length > 0 && invs.every((i) => !STATUTS_INVESTISSEMENT[i.statut].enAttente))}>
      <summary><span aria-hidden="true">🛒</span> Demander un investissement (met le dossier en pause)</summary>
      <form method="post" action="/tache1/dossiers/${d.id}/investissements" novalidate data-valider>
        <fieldset id="ligne_ids" data-groupe-requis="ligne_ids">
          <legend>Équipements à commander <span class="requis" aria-hidden="true">*</span></legend>
          <ul class="cases">${resume.aCommander.map((l) => html`<li class="champ--case">
            <input type="checkbox" id="inv-ligne-${l.id}" name="ligne_ids" value="${l.id}" checked data-montant="${(l.cout_estime || 0) * l.quantite}">
            <label for="inv-ligne-${l.id}">${l.libelle} × ${l.quantite} — ${formaterMontant((l.cout_estime || 0) * l.quantite)}</label>
          </li>`)}</ul>
          <p class="champ__erreur" id="ligne_ids-erreur" hidden><span aria-hidden="true">⛔</span> <span data-texte-erreur></span></p>
        </fieldset>
        ${champ({ nom: 'montant_estime', libelle: 'Montant total estimé (€)', type: 'number', valeur: resume.coutACommander, aide: 'Calculé à partir des coûts estimés ; ajustez si besoin.', attrs: { min: 0, step: 1, 'data-montant-total': true } })}
        ${zoneTexte({ nom: 'justification', libelle: 'Justification', requis: true, aide: 'Pourquoi cet équipement est indispensable (15 caractères minimum).', attrs: { minlength: 15, maxlength: 1000, 'data-compteur': true } })}
        <div class="formulaire__actions"><button type="submit" class="btn btn--primaire"><span aria-hidden="true">📤</span> Soumettre la demande d’investissement</button></div>
      </form>
    </details>` : zoneBloquee(droitDemande.raison)}
  </section>`;
}

function carteUneInvestissement(i, droitDecision, retour) {
  const s = STATUTS_INVESTISSEMENT[i.statut];
  return html`<li class="inv">
    <div class="inv__entete">
      <strong>${i.reference}</strong> ${badge({ ton: s.ton, icone: s.icone, libelle: s.libelle })}
      <span class="inv__montant">${formaterMontant(i.montant_estime, i.devise)}</span>
    </div>
    ${i.dossier_reference ? html`<p class="discret">Dossier <a href="/tache1/dossiers/${i.dossier_id}">${i.dossier_reference}</a> · ${i.collaborateur}</p>` : ''}
    <p>${i.justification}</p>
    <p class="discret">Demandée par ${i.demandeur_nom} le ${formaterHorodatage(i.cree_le)}${i.valideur_nom ? ` · décision de ${i.valideur_nom} le ${formaterHorodatage(i.decide_le)}` : ''}</p>
    ${i.commentaire_decision ? html`<p class="note"><span aria-hidden="true">💬</span> ${i.commentaire_decision}</p>` : ''}
    ${s.enAttente ? (droitDecision.autorise ? html`<details class="depliant">
      <summary><span aria-hidden="true">⚖️</span> Décider (provisoire — validation complète en Tâche 2)</summary>
      <form method="post" action="/tache1/investissements/${i.id}/decision" novalidate data-valider>
        <input type="hidden" name="retour" value="${retour}">
        ${zoneTexte({ nom: `commentaire-inv-${i.id}`, libelle: 'Commentaire (obligatoire en cas de refus)', name: 'commentaire', attrs: { maxlength: 500 } })}
        ${champ({ nom: `ref-inv-${i.id}`, libelle: 'N° de commande / suivi (facultatif)', name: 'ref_suivi_externe', attrs: { maxlength: 60 } })}
        <div class="formulaire__actions">
          <button type="submit" name="decision" value="APPROUVEE" class="btn btn--succes"><span aria-hidden="true">👍</span> Approuver</button>
          <button type="submit" name="decision" value="REFUSEE" class="btn btn--danger" data-exige="commentaire-inv-${i.id}" data-confirmation="Refuser la demande ${i.reference} ?"><span aria-hidden="true">👎</span> Refuser</button>
        </div>
      </form>
    </details>` : zoneBloquee(droitDecision.raison)) : ''}
  </li>`;
}

// ---------------------------------------------------------------------------
function carteActions(d, actions, identifiantPropose) {
  return html`<section class="carte carte--actions" id="actions" aria-labelledby="titre-actions">
    <h2 id="titre-actions"><span aria-hidden="true">⚡</span> Actions</h2>
    ${actions.length === 0 ? zoneBloquee('Le dossier est clôturé : il est en lecture seule.') : html`<ul class="actions">
      ${actions.map((a) => html`<li>${formulaireAction(d, a, identifiantPropose)}</li>`)}
    </ul>`}
  </section>`;
}

function formulaireAction(d, a, identifiantPropose) {
  const url = `/tache1/dossiers/${d.id}/transitions/${a.code}`;
  const variante = a.destructive ? 'danger' : a.code === 'METTRE_EN_PAUSE' ? 'secondaire' : 'primaire';
  if (!a.autorise) return bouton({ id: `action-${a.code}`, libelle: a.libelle, icone: a.icone, autorise: false, raison: a.raison, variante, type: 'button' });
  if (a.champs.length === 0) {
    return html`<form method="post" action="${url}">${bouton({ libelle: a.libelle, icone: a.icone, variante })}</form>`;
  }
  let champs;
  if (a.code === 'METTRE_EN_PAUSE') {
    champs = html`${liste({ nom: 'sous_etape', libelle: 'Motif de pause', requis: true, vide: '— Choisir —', options: PAUSES_MANUELLES.map((p) => ({ valeur: p, libelle: libelleSousEtape('EN_PAUSE', p) })), aide: 'Pour un achat, utilisez « Demander un investissement » dans la carte dédiée.' })}
      ${zoneTexte({ nom: 'motif', libelle: 'Ce qui est attendu', requis: true, aide: '10 caractères minimum.', attrs: { minlength: 10, maxlength: 500 } })}`;
  } else if (a.code === 'CREER_COMPTE') {
    champs = html`${champ({ nom: 'identifiant', libelle: 'Identifiant', valeur: identifiantPropose, requis: true, aide: 'Minuscules, chiffres, point ou tiret. Proposition automatique : prénom.nom.', attrs: { pattern: '[a-z][a-z0-9.\\-]{2,39}', 'data-message-motif': '3 à 40 caractères : minuscules, chiffres, point ou tiret, en commençant par une lettre.', autocomplete: 'off', 'data-identifiant': DOMAINE_EMAIL } })}
      ${champ({ nom: 'email', libelle: 'Adresse professionnelle', type: 'email', valeur: `${identifiantPropose}@${DOMAINE_EMAIL}`, requis: true, aide: `Domaine obligatoire : @${DOMAINE_EMAIL}`, attrs: { 'data-domaine': DOMAINE_EMAIL, autocomplete: 'off' } })}`;
  } else if (a.code === 'ANNULER') {
    champs = zoneTexte({ nom: 'motif_annulation', libelle: 'Motif d’annulation', requis: true, aide: '10 caractères minimum. Les demandes d’investissement en attente seront annulées.', name: 'motif', attrs: { minlength: 10, maxlength: 500 } });
  }
  return html`<details class="depliant depliant--action${a.destructive ? ' depliant--danger' : ''}">
    <summary><span aria-hidden="true">${a.icone}</span> ${a.libelle}…</summary>
    <form method="post" action="${url}" novalidate data-valider>
      ${champs}
      <div class="formulaire__actions">${bouton({ libelle: `Confirmer : ${a.libelle.toLowerCase()}`, icone: a.icone, variante, confirmation: a.destructive ? `Confirmer : ${a.libelle} ? Cette action est définitive.` : undefined })}</div>
    </form>
  </details>`;
}

// ---------------------------------------------------------------------------
function carteDelais(d) {
  const dl = d.delais;
  const s = STATUTS[d.statut];
  const items = [
    ['Depuis la demande', `${dl.joursDepuisCreation} j. ouvré(s)`],
    ['Dans l’étape actuelle', s.sla != null ? `${dl.joursDansStatut} j. ouvré(s) sur ${s.sla} prévu(s)` : `${dl.joursDansStatut} j. ouvré(s)`],
  ];
  if (dl.echeanceStatut) items.push(['Échéance de l’étape', formaterDate(dl.echeanceStatut)]);
  if (d.statut !== 'CLOTURE') {
    items.push(['Arrivée', libelleEcart(dl.joursAvantArrivee)]);
  }
  return html`<section class="carte" aria-labelledby="titre-delais">
    <h2 id="titre-delais"><span aria-hidden="true">⏱️</span> Délais <span class="discret">(jours ouvrés, lun.–ven.)</span></h2>
    <p>${badge(dl.indicateur)}</p>
    <dl class="infos infos--compactes">${items.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  </section>`;
}

function carteLocalisation(d, utilisateur) {
  const l = d.localisation;
  return html`<section class="carte" aria-labelledby="titre-loc">
    <h2 id="titre-loc"><span aria-hidden="true">🌍</span> Pays, fuseau, langue</h2>
    <dl class="infos infos--compactes">
      <div><dt>Pays</dt><dd><span aria-hidden="true">${l.drapeau}</span> ${l.paysNom} (${l.paysCode})</dd></div>
      <div><dt>Fuseau horaire</dt><dd>${l.fuseau} · ${l.decalage}</dd></div>
      <div><dt>Heure locale actuelle</dt><dd><span aria-hidden="true">🕒</span> ${l.heureLocale}</dd></div>
      <div><dt>Langue de travail</dt><dd><span aria-hidden="true">🗣️</span> ${l.langueLibelle} (${l.langue})</dd></div>
      ${utilisateur && utilisateur.fuseau !== l.fuseau ? html`<div><dt>Votre heure</dt><dd>${heureLocale(utilisateur.fuseau)} (${utilisateur.fuseau}, ${decalageUtc(utilisateur.fuseau)})</dd></div>` : ''}
    </dl>
  </section>`;
}

function carteRelances(d, relances, droit, suggere, jour) {
  const modele = {
    IT: `Bonjour, pouvez-vous faire avancer le dossier ${d.reference} (${d.prenom} ${d.nom}, arrivée le ${formaterDate(d.date_arrivee)}) ?`,
    RH: `Bonjour, le dossier ${d.reference} attend des informations de votre part : ${d.motif_pause || 'merci de compléter la fiche'}.`,
    MANAGER: `Bonjour, une demande d’investissement du dossier ${d.reference} attend votre validation.`,
    ADMIN: `Bonjour, le dossier ${d.reference} nécessite votre intervention.`,
  };
  return html`<section class="carte" id="relances" aria-labelledby="titre-relances">
    <h2 id="titre-relances"><span aria-hidden="true">🔔</span> Relances</h2>
    ${droit.autorise ? html`<details class="depliant">
      <summary><span aria-hidden="true">🔔</span> Relancer (suggestion : ${ROLES[suggere].libelle})</summary>
      <form method="post" action="/tache1/dossiers/${d.id}/relances" novalidate data-valider>
        ${liste({ nom: 'destinataire_role', libelle: 'Destinataire', requis: true, valeur: suggere, options: Object.entries(ROLES).map(([c, r]) => ({ valeur: c, libelle: `${r.icone} ${r.libelle}`, data: { modele: modele[c] } })), attrs: { 'data-modele-relance': true } })}
        ${liste({ nom: 'canal', libelle: 'Canal', requis: true, valeur: 'EMAIL', options: Object.entries(CANAUX).map(([c, x]) => ({ valeur: c, libelle: `${x.icone} ${x.libelle}` })) })}
        ${zoneTexte({ nom: 'message', libelle: 'Message', requis: true, valeur: modele[suggere], aide: 'Réponse attendue sous 2 jours ouvrés.', attrs: { minlength: 5, maxlength: 500, 'data-compteur': true } })}
        <div class="formulaire__actions"><button type="submit" class="btn btn--primaire"><span aria-hidden="true">📨</span> Envoyer la relance</button></div>
      </form>
    </details>` : zoneBloquee(droit.raison)}
    ${relances.length === 0 ? html`<p class="discret">Aucune relance envoyée.</p>` : html`<ul class="liste-relances">
      ${relances.map((r) => {
    const depassee = r.echeance < jour && d.statut === r.statut_dossier && d.statut !== 'CLOTURE';
    return html`<li>
          <p><strong>${CANAUX[r.canal].icone} ${ROLES[r.destinataire_role].libelle}</strong>${r.destinataire_nom ? ` (${r.destinataire_nom})` : ''} — par ${r.auteur_nom}, ${formaterHorodatage(r.cree_le)}</p>
          <p class="discret">« ${r.message} »</p>
          ${depassee ? badge({ ton: 'danger', icone: '⏰', libelle: `Échéance dépassée (${formaterDate(r.echeance)})` })
    : d.statut === r.statut_dossier && d.statut !== 'CLOTURE' ? badge({ ton: 'info', icone: '⌛', libelle: `Réponse attendue le ${formaterDate(r.echeance)}` })
      : badge({ ton: 'success', icone: '✔️', libelle: 'Le dossier a avancé depuis' })}
        </li>`;
  })}
    </ul>`}
  </section>`;
}

function carteHistorique(historique, fuseau) {
  return html`<section class="carte" id="historique" aria-labelledby="titre-histo">
    <h2 id="titre-histo"><span aria-hidden="true">🕘</span> Historique <span class="discret">(heures : ${fuseau})</span></h2>
    <ol class="chronologie">
      ${historique.map((h) => html`<li class="chronologie__item">
        <span class="chronologie__icone" aria-hidden="true">${ICONES_HISTO[h.type]}</span>
        <div>
          <p class="chronologie__meta"><time datetime="${h.horodatage}">${formaterHorodatage(h.horodatage, fuseau)}</time> · <strong>${LIBELLES_HISTO[h.type]}</strong> · ${h.acteur_nom ? `${h.acteur_nom} (${ROLES[h.acteur_role]?.libelle || h.acteur_role})` : 'Système'}</p>
          <p>${h.message}</p>
          ${h.statut_apres && h.statut_avant !== h.statut_apres ? html`<p class="chronologie__statuts">${h.statut_avant ? html`${badgeStatut(h.statut_avant)} <span aria-hidden="true">→</span><span class="sr-only"> vers </span> ` : ''}${badgeStatut(h.statut_apres, h.sous_etape)}</p>` : ''}
        </div>
      </li>`)}
    </ol>
  </section>`;
}

// ---------------------------------------------------------------------------
function vueDetail(donnees, utilisateur) {
  const { dossier: d, lignes, resumeMateriel, investissements, relances, historique, actions, droits, relanceSuggeree, identifiantPropose } = donnees;
  const retour = `/tache1/dossiers/${d.id}#investissements`;
  return html`
  <div class="titre-page">
    <div>
      <p class="ref ref--grande">${d.reference}</p>
      <h1>${d.prenom} ${d.nom}</h1>
      <p class="badges">${badgeStatut(d.statut, d.sous_etape)} ${badge(d.delais.indicateur)} ${d.priorite === 'HAUTE' ? badge({ ton: 'danger', icone: '🔺', libelle: 'Priorité haute' }) : ''}</p>
    </div>
  </div>

  ${etapes(d)}

  ${d.statut === 'EN_PAUSE' ? html`<div class="alerte alerte--avertissement" role="note">
    <span class="alerte__icone" aria-hidden="true">⏸️</span>
    <p><strong>Dossier en pause — ${libelleSousEtape('EN_PAUSE', d.sous_etape)}.</strong> ${d.motif_pause || ''}<br>
    Reprise vers l’étape « ${STATUTS[d.statut_avant_pause || 'VERIF_MATERIEL'].libelle} » via l’action « Reprendre le dossier ».</p>
  </div>` : ''}
  ${d.statut === 'CLOTURE' ? html`<div class="alerte alerte--${d.sous_etape === 'ANNULE' ? 'erreur' : 'info'}" role="note">
    <span class="alerte__icone" aria-hidden="true">${d.sous_etape === 'ANNULE' ? '✖️' : '📁'}</span>
    <p><strong>Dossier ${d.sous_etape === 'ANNULE' ? 'annulé' : 'terminé'} le ${formaterHorodatage(d.cloture_le, utilisateur?.fuseau)}.</strong> ${d.motif_cloture || ''} Il est désormais en lecture seule.</p>
  </div>` : ''}

  <div class="mise-en-page">
    <div class="colonne-principale">
      ${carteCollaborateur(d, droits.modifier)}
      ${carteMateriel(d, lignes, resumeMateriel, droits.materiel)}
      ${carteInvestissements(d, investissements, resumeMateriel, droits.investissement, droits.decisionInvestissement, retour)}
      ${carteHistorique(historique, utilisateur?.fuseau || 'Europe/Paris')}
    </div>
    <aside class="colonne-laterale" aria-label="Actions et informations complémentaires">
      ${carteActions(d, actions, identifiantPropose)}
      ${carteDelais(d)}
      ${carteLocalisation(d, utilisateur)}
      ${carteRelances(d, relances, droits.relance, relanceSuggeree, d.delais.jour)}
    </aside>
  </div>`;
}

module.exports = { vueDetail, carteUneInvestissement };
