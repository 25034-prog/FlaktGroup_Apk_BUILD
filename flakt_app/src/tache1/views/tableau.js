'use strict';
/** Vue : tableau de bord des dossiers d'arrivée. */
const { html, attr } = require('../../core/html');
const { badge, badgeStatut, bouton } = require('../../core/composants');
const { STATUTS } = require('../../domain/statuts');
const { PAYS, formaterDate, libelleEcart } = require('../../domain/referentiels');

function normaliser(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function vueTableau({ tous, idsVisibles, compteurs, nbAlertes, filtres, droitCreation }) {
  const nbVisibles = idsVisibles.size;
  const paysPresents = PAYS.filter((p) => tous.some((d) => d.pays_code === p.code));
  const lienFiltre = (params) => `/tache1?${new URLSearchParams(params)}`;

  return html`
  <div class="titre-page">
    <div>
      <h1>Tableau de bord des arrivées</h1>
      <p class="sous-titre">Suivi des demandes de création de compte, de la demande RH jusqu’à l’activation.</p>
    </div>
    ${droitCreation.autorise
    ? html`<a class="btn btn--primaire" href="/tache1/dossiers/nouveau"><span aria-hidden="true">➕</span> Nouvelle demande</a>`
    : bouton({ id: 'nouvelle-demande', libelle: 'Nouvelle demande', icone: '➕', autorise: false, raison: droitCreation.raison, type: 'button' })}
  </div>

  <section aria-labelledby="titre-synthese">
    <h2 id="titre-synthese" class="sr-only">Synthèse par statut</h2>
    <ul class="kpis">
      ${Object.entries(STATUTS).map(([code, s]) => html`<li>
        <a class="kpi kpi--${s.ton}" href="${lienFiltre({ statut: code })}" data-filtre-rapide="statut" data-valeur="${code}"${filtres.statut === code ? html` aria-current="true"` : ''}>
          <span class="kpi__icone" aria-hidden="true">${s.icone}</span>
          <span class="kpi__nombre">${compteurs[code]}</span>
          <span class="kpi__libelle">${s.libelle}</span>
        </a></li>`)}
      <li>
        <a class="kpi kpi--danger" href="${lienFiltre({ alerte: '1' })}" data-filtre-rapide="alerte" data-valeur="1"${filtres.alerte ? html` aria-current="true"` : ''}>
          <span class="kpi__icone" aria-hidden="true">⚠️</span>
          <span class="kpi__nombre">${nbAlertes}</span>
          <span class="kpi__libelle">En retard ou à risque</span>
        </a>
      </li>
    </ul>
  </section>

  <section class="carte" aria-labelledby="titre-dossiers">
    <h2 id="titre-dossiers">Dossiers</h2>
    <form class="filtres" method="get" action="/tache1" role="search" data-filtres>
      <div class="champ champ--recherche">
        <label for="q">Rechercher</label>
        <input id="q" name="q" type="search" value="${filtres.q || ''}" placeholder="Nom, référence, poste, site…" autocomplete="off" aria-describedby="q-aide">
        <p class="champ__aide" id="q-aide">Raccourci : touche <kbd>/</kbd>. Le filtrage est immédiat.</p>
      </div>
      <div class="champ">
        <label for="statut">Statut</label>
        <select id="statut" name="statut">
          <option value="">Tous les statuts</option>
          ${Object.entries(STATUTS).map(([c, s]) => html`<option value="${c}"${attr('selected', filtres.statut === c)}>${s.icone} ${s.libelle}</option>`)}
        </select>
      </div>
      <div class="champ">
        <label for="pays">Pays</label>
        <select id="pays" name="pays">
          <option value="">Tous les pays</option>
          ${paysPresents.map((p) => html`<option value="${p.code}"${attr('selected', filtres.pays === p.code)}>${p.drapeau} ${p.nom}</option>`)}
        </select>
      </div>
      <div class="champ champ--case">
        <input id="alerte" name="alerte" type="checkbox" value="1"${attr('checked', !!filtres.alerte)}>
        <label for="alerte"><span aria-hidden="true">⚠️</span> Uniquement en retard ou à risque</label>
      </div>
      <div class="filtres__actions">
        <button type="submit" class="btn btn--secondaire" data-sans-js>Filtrer</button>
        <a class="btn btn--lien" href="/tache1" data-reinitialiser>Réinitialiser</a>
      </div>
    </form>

    <p class="compteur" id="nb-resultats" aria-live="polite"><strong data-nb>${nbVisibles}</strong> dossier(s) affiché(s) sur ${tous.length}</p>

    <div class="table-conteneur">
      <table class="table table--dossiers">
        <caption class="sr-only">Liste des dossiers d’arrivée, triés par date d’arrivée</caption>
        <thead>
          <tr>
            <th scope="col">Collaborateur</th>
            <th scope="col">Poste &amp; site</th>
            <th scope="col">Pays · fuseau · langue</th>
            <th scope="col">Arrivée</th>
            <th scope="col">Statut</th>
            <th scope="col">Délais</th>
          </tr>
        </thead>
        <tbody>
          ${tous.map((d) => html`<tr data-ligne-dossier
              data-texte="${normaliser([d.reference, d.prenom, d.nom, d.poste, d.site, d.departement, d.pays_nom].join(' '))}"
              data-statut="${d.statut}" data-pays="${d.pays_code}" data-alerte="${['RETARD', 'RISQUE'].includes(d.delais.indicateur.code) ? '1' : '0'}"
              ${attr('hidden', !idsVisibles.has(d.id))}>
            <td data-titre="Collaborateur">
              <a class="lien-dossier" href="/tache1/dossiers/${d.id}"><strong>${d.prenom} ${d.nom}</strong></a>
              <span class="ref">${d.reference}</span>
              ${d.priorite === 'HAUTE' ? badge({ ton: 'danger', icone: '🔺', libelle: 'Priorité haute', classe: 'badge--mini' }) : ''}
            </td>
            <td data-titre="Poste &amp; site">${d.poste}<br><span class="discret">${d.departement} · ${d.site}</span></td>
            <td data-titre="Localisation">
              <span aria-hidden="true">${d.localisation.drapeau}</span> ${d.localisation.paysNom}<br>
              <span class="discret">${d.localisation.fuseau} (${d.localisation.decalage}) · ${d.localisation.langueLibelle}</span>
            </td>
            <td data-titre="Arrivée">
              <time datetime="${d.date_arrivee}">${formaterDate(d.date_arrivee)}</time><br>
              <span class="discret">${d.statut === 'CLOTURE' ? '—' : libelleEcart(d.delais.joursAvantArrivee)}</span>
            </td>
            <td data-titre="Statut">${badgeStatut(d.statut, d.sous_etape)}</td>
            <td data-titre="Délais">${badge(d.delais.indicateur)}</td>
          </tr>`)}
        </tbody>
      </table>
    </div>
    <div class="vide" data-vide${attr('hidden', nbVisibles > 0)}>
      <p><span aria-hidden="true">🔎</span> Aucun dossier ne correspond à ces critères.</p>
      <a class="btn btn--secondaire" href="/tache1" data-reinitialiser>Réinitialiser les filtres</a>
    </div>
  </section>`;
}

module.exports = { vueTableau };
