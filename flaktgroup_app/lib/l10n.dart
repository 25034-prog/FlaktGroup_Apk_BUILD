import 'package:flutter/widgets.dart';

/// Textes de l'interface en français et en anglais.
///
/// Usage dans un widget : `context.tr('cle')` ou
/// `context.tr('cle', {'n': 3})` pour remplacer `{n}`.
/// Changer `langueCourante.value` retraduit toute l'application.

enum Langue { fr, en }

/// Langue active (FR par défaut, EN pour le manager suédois).
final ValueNotifier<Langue> langueCourante = ValueNotifier(Langue.fr);

extension Traduction on BuildContext {
  bool get estFr => Localizations.localeOf(this).languageCode == 'fr';

  String tr(String cle, [Map<String, Object?> params = const {}]) {
    final t = _textes[cle];
    var texte = t == null ? cle : (estFr ? t.$1 : t.$2);
    params.forEach((k, v) => texte = texte.replaceAll('{$k}', '${v ?? ''}'));
    return texte;
  }
}

const Map<String, (String, String)> _textes = {
  // Général
  'app_titre': ('Jour 1 → Dernier jour', 'Day 1 → Last day'),
  'app_sous_titre': (
    'Cycle de vie des collaborateurs FläktGroup',
    'FläktGroup employee lifecycle'
  ),
  'changer_langue': ('Changer de langue (FR / EN)', 'Switch language (FR / EN)'),
  'changer_role': ('Changer de rôle', 'Switch role'),
  'actualiser': ('Actualiser', 'Refresh'),
  'chargement': ('Chargement…', 'Loading…'),
  'reessayer': ('Réessayer', 'Retry'),
  'statut': ('Statut', 'Status'),

  // Sélecteur de rôle
  'choisir_role': ('Qui êtes-vous ?', 'Who are you?'),
  'choisir_role_aide': (
    "Choisissez un profil pour tester l'application en un clic.",
    'Pick a profile to try the app in one click.'
  ),
  'role_rh_desc': (
    'Déclare les arrivées et les départs',
    'Declares arrivals and departures'
  ),
  'role_it_desc': (
    'Matériel, comptes, suivi mail et fermeture',
    'Hardware, accounts, mail monitoring and closure'
  ),
  'role_manager_desc': (
    'Suit son équipe · Suède · EN / FR',
    'Follows the team · Sweden · EN / FR'
  ),
  'badge_a_traiter': ('{n} à traiter', '{n} to do'),
  'badge_equipe': ('{n} en cours dans votre équipe', '{n} active in your team'),
  'badge_rien': ('Rien à traiter', 'Nothing to do'),
  'compteurs_indispo': (
    'Compteurs indisponibles : serveur injoignable.',
    'Counters unavailable: server unreachable.'
  ),

  // Tableau de bord
  'filtre_tous': ('Tous', 'All'),
  'filtre_a_traiter': ('À traiter par moi', 'My to-do'),
  'filtre_equipe': ('Mon équipe', 'My team'),
  'filtre_pause': ('En pause', 'On hold'),
  'filtre_fermes': ('Fermés', 'Closed'),
  'recherche': ('Rechercher un nom ou un poste', 'Search by name or job title'),
  'effacer': ('Effacer', 'Clear'),
  'resultats': ('{n} dossier(s)', '{n} file(s)'),
  'aucun_dossier': ('Aucun dossier ne correspond.', 'No matching file.'),
  'nouvelle_arrivee': ('Nouvelle arrivée', 'New arrival'),
  'action_attendue_vous': ('Action attendue de vous', 'Your action is required'),
  'en_attente_de': ('En attente : {role}', 'Waiting for: {role}'),
  'dossier_termine': ('Dossier terminé', 'File completed'),
  'etape_x': ('Étape {n}/10', 'Step {n}/10'),
  'manager_label': ('Manager', 'Manager'),

  // Formulaire nouvelle arrivée
  'form_intro': (
    "La demande sera transmise à l'IT pour la vérification du matériel.",
    'The request will be sent to IT for the hardware check.'
  ),
  'champ_nom': ("Nom complet de l'employé", 'Employee full name'),
  'champ_poste': ('Poste', 'Job title'),
  'champ_manager': ('Manager', 'Manager'),
  'champ_date_arrivee': ("Date d'arrivée", 'Start date'),
  'champ_obligatoire': ('Champ obligatoire', 'Required field'),
  'choisir_manager': ('Choisissez un manager', 'Select a manager'),
  'aucun_manager': (
    'Aucun manager disponible : complétez config.dart ou ajoutez ?action=managers à l’API.',
    'No manager available: fill in config.dart or add ?action=managers to the API.'
  ),
  'creer_dossier': ('Créer le dossier', 'Create the file'),
  'dossier_cree': (
    "Dossier créé : en attente de l'IT.",
    'File created: waiting for IT.'
  ),
  'langue_recap': ('Récapitulatif envoyé en {langue}.', 'Summary sent in {langue}.'),
  'langue_fr': ('français', 'French'),
  'langue_en': ('anglais', 'English'),

  // Détail d'un dossier
  'acces_titre': ('Accès applications externes', 'External applications access'),
  'acces_ouvert': ('OUVERT', 'OPEN'),
  'acces_bloque': ('BLOQUÉ', 'BLOCKED'),
  'acces_inconnu': ("Statut d'accès indisponible", 'Access status unavailable'),
  'recap_titre': ('Récapitulatif', 'Summary'),
  'date_arrivee': ("Date d'arrivée", 'Start date'),
  'email': ('Email professionnel', 'Work email'),
  'email_absent': ('Pas encore créé', 'Not created yet'),
  'date_depart': ('Date de départ', 'Leaving date'),
  'suivi_mail': ('Suivi de la boîte mail', 'Mailbox monitoring'),
  'suivi_jours': ("{n} jours (jusqu'au {date})", '{n} days (until {date})'),
  'suivi_jours_simple': ('{n} jours', '{n} days'),
  'date_fermeture': ('Date de fermeture', 'Closure date'),
  'actions_titre': ('Actions', 'Actions'),
  'aucune_action_manager': (
    'Consultation uniquement : le manager suit le dossier sans le modifier.',
    'Read-only: managers follow the file without changing it.'
  ),
  'attente_autre': (
    'Aucune action pour vous. Prochaine étape attendue de : {role}.',
    'No action for you. Next step expected from: {role}.'
  ),
  'dossier_termine_desc': (
    "Le compte est fermé et l'accès aux applications externes est coupé. Dossier terminé.",
    'The account is closed and external access is revoked. File completed.'
  ),
  'confirmer_titre': ('Action irréversible', 'Irreversible action'),
  'confirmer_fermeture': (
    "Fermer définitivement le compte de {nom} ?\n\nL'accès aux applications externes sera coupé.",
    "Permanently close {nom}'s account?\n\nAccess to external applications will be revoked."
  ),
  'annuler': ('Annuler', 'Cancel'),
  'confirmer': ('Confirmer', 'Confirm'),
  'etape_ok': ('Étape enregistrée : {statut}', 'Step saved: {statut}'),
  'champ_duree': ('Durée du suivi mail (jours)', 'Mail monitoring duration (days)'),
  'duree_defaut': ('Par défaut : 30 jours', 'Default: 30 days'),
  'duree_invalide': ('Entre 1 et 365 jours', 'Between 1 and 365 days'),
  'etapes_titre': ('Les 10 étapes', 'The 10 steps'),
  'etape_fait': ('Fait', 'Done'),
  'etape_en_cours': ('En cours', 'In progress'),
  'etape_bloquee': ('En pause', 'On hold'),
  'etape_a_venir': ('À venir', 'Upcoming'),
  'etape_ignoree': ('Non nécessaire', 'Not needed'),
  'historique_titre': ('Historique', 'History'),
  'historique_vide': ('Aucune action enregistrée.', 'No action recorded yet.'),
  'notifications_titre': ('Notifications', 'Notifications'),
  'non_lu': ('Non lue', 'Unread'),
  'pour': ('Pour : {dest}', 'To: {dest}'),

  // Erreurs réseau / API
  'err_reseau': (
    "Serveur injoignable. Vérifiez que l'API PHP est démarrée.",
    'Server unreachable. Check that the PHP API is running.'
  ),
  'err_timeout': (
    'Le serveur ne répond pas (délai dépassé).',
    'The server is not responding (timeout).'
  ),
  'err_format': ('Réponse invalide du serveur.', 'Invalid server response.'),
  'err_serveur': ('Erreur du serveur.', 'Server error.'),
  'err_refus': ('Action refusée par le serveur.', 'Action refused by the server.'),
};
