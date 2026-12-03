'use strict';
/**
 * Jeu de données de démonstration.
 * Les dossiers sont créés en « remontant le temps » via l'horloge injectable
 * et en passant par les VRAIS services métier : historique, délais et
 * relances sont donc cohérents avec les règles.
 */
const horloge = require('../domain/horloge');
const jo = require('../domain/joursOuvres');
const dossiers = require('../domain/dossiers.service');
const materiel = require('../domain/materiel.service');
const investissements = require('../domain/investissements.service');
const relances = require('../domain/relances.service');
const { creerUtilisateur, trouverUtilisateur } = require('../profil/utilisateurs');
const depot = require('../domain/depot');

const UTILISATEURS = [
  { nom: 'Claire Martin', email: 'claire.martin@flaktgroup.com', role: 'RH', pays_code: 'FR', fuseau: 'Europe/Paris', langue: 'fr' },
  { nom: 'Lars Johansson', email: 'lars.johansson@flaktgroup.com', role: 'IT', pays_code: 'SE', fuseau: 'Europe/Stockholm', langue: 'sv' },
  { nom: 'Priya Sharma', email: 'priya.sharma@flaktgroup.com', role: 'IT', pays_code: 'IN', fuseau: 'Asia/Kolkata', langue: 'en' },
  { nom: 'Thomas Weber', email: 'thomas.weber@flaktgroup.com', role: 'MANAGER', pays_code: 'DE', fuseau: 'Europe/Berlin', langue: 'de' },
  { nom: 'Nadia Benali', email: 'nadia.benali@flaktgroup.com', role: 'ADMIN', pays_code: 'FR', fuseau: 'Europe/Paris', langue: 'fr' },
];

function remplir(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM utilisateurs').get().n > 0) return false;
  const ids = UTILISATEURS.map((u) => creerUtilisateur(db, u));
  const [rh, itSe, itIn, manager, admin] = ids.map((id) => trouverUtilisateur(db, id));

  const reel = horloge.maintenant();
  const aujourdhui = jo.aujourdhui('Europe/Paris', reel);
  // Se placer n jours ouvrés dans le passé (heure UTC donnée).
  const aller = (n, heure = 9) => horloge.figer(`${jo.ajouterJoursOuvres(aujourdhui, -n)}T${String(heure).padStart(2, '0')}:00:00Z`);
  // Date d'arrivée à n jours ouvrés (toujours un jour ouvré, même si la démo est lancée un week-end).
  const arrivee = (n) => (n === 0 && !jo.estJourOuvre(aujourdhui) ? jo.ajouterJoursOuvres(aujourdhui, -1) : jo.ajouterJoursOuvres(aujourdhui, n));
  const creer = (donnees, kit = ['PC_PORTABLE', 'ECRAN', 'CASQUE', 'BADGE']) => dossiers.creerDossier(db, { manager_id: manager.id, kit, ...donnees }, rh).id;
  const ligne = (id, libelle) => depot.lireLignes(db, id).find((l) => l.libelle.startsWith(libelle)).id;
  const statuer = (id, libelle, statut, acteur, commentaire) => materiel.majStatutLigne(db, id, ligne(id, libelle), { statut, commentaire }, acteur);

  try {
    // 1. Nouvelle demande du jour — dans les délais
    aller(0, 8);
    creer({ prenom: 'Sophie', nom: 'Durand', poste: 'Ingénieure R&D ventilation', departement: 'R&D', site: 'Lyon', pays_code: 'FR', date_arrivee: arrivee(8), email_perso: 'sophie.durand@exemple.fr' });

    // 2. Demande non prise en charge depuis 5 j. ouvrés — EN RETARD
    aller(5);
    creer({ prenom: 'Erik', nom: 'Lindqvist', poste: 'Technicien SAV', departement: 'Service', site: 'Jönköping', pays_code: 'SE', date_arrivee: arrivee(6), priorite: 'HAUTE' });

    // 3. Vérification en cours (Inde)
    aller(3);
    const aarav = creer({ prenom: 'Aarav', nom: 'Patel', poste: 'Data analyst', departement: 'Digital', site: 'Pune', pays_code: 'IN', date_arrivee: arrivee(10) }, ['PC_PORTABLE', 'ECRAN', 'STATION_ACCUEIL', 'BADGE']);
    aller(2, 6);
    dossiers.executerTransition(db, aarav, 'DEMARRER_VERIF', {}, itIn);
    statuer(aarav, 'Ordinateur', 'DISPONIBLE', itIn, 'Asset PUN-4471');
    statuer(aarav, 'Badge', 'RESERVE', itIn);

    // 4. En pause : investissement en attente (Allemagne) + relance
    aller(6);
    const julia = creer({ prenom: 'Julia', nom: 'Schneider', poste: 'Responsable achats', departement: 'Achats', site: 'Herford', pays_code: 'DE', date_arrivee: arrivee(9) }, ['PC_PORTABLE', 'ECRAN', 'LICENCE', 'BADGE']);
    aller(5);
    dossiers.executerTransition(db, julia, 'DEMARRER_VERIF', {}, itSe);
    statuer(julia, 'Ordinateur', 'DISPONIBLE', itSe);
    statuer(julia, 'Écran', 'DISPONIBLE', itSe);
    statuer(julia, 'Badge', 'RESERVE', itSe);
    aller(3);
    statuer(julia, 'Licence', 'A_COMMANDER', itSe, 'Licence SAP Ariba non disponible dans le pool');
    investissements.creerDemandeInvestissement(db, julia, {
      ligne_ids: [ligne(julia, 'Licence')], justification: 'Licence SAP Ariba indispensable au poste de responsable achats dès le premier jour.',
    }, itSe);
    aller(1, 10);
    relances.creerRelance(db, julia, { destinataire_role: 'MANAGER', canal: 'TEAMS', message: 'Pouvez-vous valider la demande d’investissement pour la licence SAP Ariba ? Arrivée prévue bientôt.' }, itSe);

    // 5. En pause : attente d'informations RH (Italie)
    aller(4);
    const marco = creer({ prenom: 'Marco', nom: 'Rossi', poste: 'Commercial grands comptes', departement: 'Ventes', site: 'Milan (à confirmer)', pays_code: 'IT', date_arrivee: arrivee(12) }, ['PC_PORTABLE', 'TELEPHONE', 'BADGE']);
    aller(3);
    dossiers.executerTransition(db, marco, 'METTRE_EN_PAUSE', { sous_etape: 'ATTENTE_INFO_RH', motif: 'Site de rattachement à confirmer (Milan ou Bologne) pour le badge.' }, itSe);

    // 6. Matériel prêt, arrivée imminente — À RISQUE (Finlande)
    aller(4);
    const mikko = creer({ prenom: 'Mikko', nom: 'Virtanen', poste: 'Automaticien', departement: 'Production', site: 'Kokkola', pays_code: 'FI', date_arrivee: arrivee(2) }, ['PC_PORTABLE', 'BADGE']);
    aller(2);
    dossiers.executerTransition(db, mikko, 'DEMARRER_VERIF', {}, itSe);
    statuer(mikko, 'Ordinateur', 'DISPONIBLE', itSe);
    statuer(mikko, 'Badge', 'RESERVE', itSe);

    // 7. Compte créé, accès envoyés, arrivée aujourd'hui (Royaume-Uni)
    aller(8);
    const emma = creer({ prenom: 'Emma', nom: 'Wilson', poste: 'Chargée de communication', departement: 'Marketing', site: 'Londres', pays_code: 'GB', date_arrivee: arrivee(0) });
    aller(7);
    dossiers.executerTransition(db, emma, 'DEMARRER_VERIF', {}, itSe);
    ['Ordinateur', 'Écran', 'Casque', 'Badge'].forEach((l) => statuer(emma, l, 'DISPONIBLE', itSe));
    aller(5);
    dossiers.executerTransition(db, emma, 'CREER_COMPTE', { identifiant: 'emma.wilson', email: 'emma.wilson@flaktgroup.com' }, itSe);
    aller(4);
    dossiers.executerTransition(db, emma, 'ENVOYER_ACCES', {}, itSe);

    // 8. Actif (Chine)
    aller(15);
    const chen = creer({ prenom: 'Wei', nom: 'Chen', poste: 'Ingénieur qualité', departement: 'Qualité', site: 'Shanghai', pays_code: 'CN', date_arrivee: arrivee(-3) }, ['PC_PORTABLE', 'BADGE']);
    aller(14);
    dossiers.executerTransition(db, chen, 'DEMARRER_VERIF', {}, itIn);
    statuer(chen, 'Ordinateur', 'DISPONIBLE', itIn);
    statuer(chen, 'Badge', 'LIVRE', itIn);
    aller(12);
    dossiers.executerTransition(db, chen, 'CREER_COMPTE', { identifiant: 'wei.chen', email: 'wei.chen@flaktgroup.com' }, itIn);
    dossiers.executerTransition(db, chen, 'ENVOYER_ACCES', {}, itIn);
    aller(3);
    dossiers.executerTransition(db, chen, 'ACTIVER', {}, itIn);

    // 9. Clôturé (France)
    aller(25);
    const lucas = creer({ prenom: 'Lucas', nom: 'Bernard', poste: 'Contrôleur de gestion', departement: 'Finance', site: 'Paris', pays_code: 'FR', date_arrivee: arrivee(-12) }, ['PC_PORTABLE']);
    aller(24);
    dossiers.executerTransition(db, lucas, 'DEMARRER_VERIF', {}, admin);
    statuer(lucas, 'Ordinateur', 'DISPONIBLE', admin);
    dossiers.executerTransition(db, lucas, 'CREER_COMPTE', { identifiant: 'lucas.bernard', email: 'lucas.bernard@flaktgroup.com' }, admin);
    dossiers.executerTransition(db, lucas, 'ENVOYER_ACCES', {}, admin);
    aller(12);
    dossiers.executerTransition(db, lucas, 'ACTIVER', {}, rh);
    aller(8);
    dossiers.executerTransition(db, lucas, 'CLOTURER', {}, rh);

    // 10. Annulé (Espagne)
    aller(10);
    const ana = creer({ prenom: 'Ana', nom: 'García', poste: 'Acheteuse', departement: 'Achats', site: 'Madrid', pays_code: 'ES', date_arrivee: arrivee(1) });
    aller(9);
    dossiers.executerTransition(db, ana, 'ANNULER', { motif: 'La candidate a décliné la proposition d’embauche.' }, rh);
  } finally {
    horloge.liberer();
  }
  return true;
}

module.exports = { remplir, UTILISATEURS };
