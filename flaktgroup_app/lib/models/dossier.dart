import '../utils.dart';
import 'json_utils.dart';
import 'manager.dart';
import 'role.dart';
import 'statut.dart';

/// Un dossier collaborateur, tel que renvoyé par `?action=dossiers`.
class Dossier {
  const Dossier({
    required this.id,
    required this.nomEmploye,
    required this.poste,
    required this.statut,
    required this.statutCode,
    this.managerId,
    this.managerNom,
    this.managerPays,
    this.emailCompte,
    this.dateArrivee,
    this.dateDepart,
    this.dureeSuiviMail,
    this.dateFermeture,
  });

  final int id;
  final String nomEmploye;
  final String poste;
  final Statut statut;

  /// Code brut reçu de l'API (utile si le statut est inconnu).
  final String statutCode;
  final int? managerId;
  final String? managerNom;
  final String? managerPays;
  final String? emailCompte;
  final DateTime? dateArrivee;
  final DateTime? dateDepart;
  final int? dureeSuiviMail;
  final DateTime? dateFermeture;

  factory Dossier.fromJson(Map<String, dynamic> j) {
    final code = asString(j['statut']) ?? '';
    return Dossier(
      id: asInt(j['id'] ?? j['dossier_id']) ?? 0,
      nomEmploye: asString(j['nom_employe']) ?? '—',
      poste: asString(j['poste']) ?? '—',
      statut: Statut.fromCode(code),
      statutCode: code,
      managerId: asInt(j['manager_id']),
      managerNom: asString(j['manager_nom']),
      managerPays: asString(j['manager_pays']),
      emailCompte: asString(j['email_compte']),
      dateArrivee: asDate(j['date_arrivee']),
      dateDepart: asDate(j['date_depart']),
      dureeSuiviMail: asInt(j['duree_suivi_mail']),
      dateFermeture: asDate(j['date_fermeture']),
    );
  }

  Manager? get manager => managerId == null
      ? null
      : Manager(id: managerId!, nom: managerNom ?? '—', pays: managerPays);

  /// Langue des messages au manager (FR ou EN selon son pays).
  bool get managerFrancophone => estPaysFrancophone(managerPays);

  /// Date de fin du suivi de la boîte mail.
  DateTime? get finSuiviMail => (dateDepart == null || dureeSuiviMail == null)
      ? null
      : dateDepart!.add(Duration(days: dureeSuiviMail!));

  /// Vrai si ce dossier fait partie de l'équipe du manager de démo.
  bool estSuiviPar(Role role) {
    if (role != Role.manager) return false;
    if (managerId != null && managerId == role.managerId) return true;
    return managerNom != null && normaliser(managerNom!) == normaliser(role.personne);
  }
}
