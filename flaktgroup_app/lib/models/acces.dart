import 'json_utils.dart';

/// Réponse de l'endpoint transversal `?action=acces&id=…`, interrogeable
/// par toutes les applications de l'équipe.
class AccesInfo {
  const AccesInfo({
    required this.dossierId,
    required this.nomEmploye,
    required this.statut,
    required this.accesAutorise,
  });

  final int dossierId;
  final String nomEmploye;
  final String statut;
  final bool accesAutorise;

  factory AccesInfo.fromJson(Map<String, dynamic> j) => AccesInfo(
        dossierId: asInt(j['dossier_id'] ?? j['id']) ?? 0,
        nomEmploye: asString(j['nom_employe']) ?? '—',
        statut: asString(j['statut']) ?? '',
        accesAutorise: asBool(j['acces_autorise']),
      );
}
