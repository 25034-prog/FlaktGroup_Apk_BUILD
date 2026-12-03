import 'dossier.dart';
import 'json_utils.dart';
import 'statut.dart';

/// Une ligne de l'historique d'un dossier.
class EvenementHistorique {
  const EvenementHistorique({
    required this.action,
    required this.statutApres,
    this.date,
    this.auteur,
  });

  final String action;
  final Statut statutApres;
  final DateTime? date;
  final String? auteur;

  factory EvenementHistorique.fromJson(Map<String, dynamic> j) =>
      EvenementHistorique(
        action: asString(j['action']) ?? '—',
        statutApres: Statut.fromCode(asString(j['statut_apres'])),
        date: asDate(j['date_action']),
        auteur: asString(j['role'] ?? j['acteur'] ?? j['utilisateur']),
      );
}

/// Une notification liée au dossier (récapitulatif manager, rappels…).
/// Les noms de champs varient selon les API : on en accepte plusieurs.
class NotificationDossier {
  const NotificationDossier({
    required this.message,
    this.sujet,
    this.destinataire,
    this.langue,
    this.date,
    this.lu,
  });

  final String message;
  final String? sujet;
  final String? destinataire;
  final String? langue;
  final DateTime? date;

  /// null si l'API ne fournit pas l'information.
  final bool? lu;

  factory NotificationDossier.fromJson(Map<String, dynamic> j) =>
      NotificationDossier(
        message: asString(j['message'] ?? j['contenu'] ?? j['texte'] ?? j['corps']) ?? '',
        sujet: asString(j['sujet'] ?? j['objet'] ?? j['titre']),
        destinataire: asString(j['destinataire'] ?? j['destinataire_role'] ?? j['role']),
        langue: asString(j['langue']),
        date: asDate(j['date_envoi'] ?? j['date_notification'] ?? j['date_creation'] ?? j['date']),
        lu: j.containsKey('lu') ? asBool(j['lu']) : null,
      );
}

/// Réponse complète de `?action=dossier_detail&id=…`.
class DossierDetail {
  const DossierDetail({
    required this.dossier,
    required this.historique,
    required this.notifications,
  });

  final Dossier dossier;

  /// Du plus récent au plus ancien.
  final List<EvenementHistorique> historique;
  final List<NotificationDossier> notifications;

  /// Statuts déjà traversés (pour savoir si la pause a eu lieu).
  Set<Statut> get statutsVisites =>
      {...historique.map((e) => e.statutApres), dossier.statut};

  /// Accepte `{"dossier": {...}, "historique": [...]}` ou les champs du
  /// dossier directement à la racine.
  factory DossierDetail.fromJson(Map<String, dynamic> j) {
    final brut = j['dossier'] is Map
        ? Map<String, dynamic>.from(j['dossier'] as Map)
        : j;

    // Tri du plus récent au plus ancien ; à date égale, l'ordre de l'API
    // (chronologique) est conservé puis inversé.
    final evenements = listeDeMaps(j['historique'])
        .map(EvenementHistorique.fromJson)
        .toList();
    final indices = List.generate(evenements.length, (i) => i)
      ..sort((a, b) {
        final da = evenements[a].date;
        final db = evenements[b].date;
        if (da != null && db != null && da != db) return db.compareTo(da);
        return b.compareTo(a);
      });

    return DossierDetail(
      dossier: Dossier.fromJson(brut),
      historique: [for (final i in indices) evenements[i]],
      notifications: listeDeMaps(j['notifications'])
          .map(NotificationDossier.fromJson)
          .toList(),
    );
  }
}
