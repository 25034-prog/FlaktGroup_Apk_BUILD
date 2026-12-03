import '../utils.dart';
import 'json_utils.dart';

/// Un manager, avec son pays : le pays décide de la langue des messages.
class Manager {
  const Manager({required this.id, required this.nom, this.pays});

  final int id;
  final String nom;
  final String? pays;

  bool get francophone => estPaysFrancophone(pays);
  String get codeLangue => francophone ? 'FR' : 'EN';

  factory Manager.fromJson(Map<String, dynamic> j) => Manager(
        id: asInt(j['id'] ?? j['manager_id']) ?? 0,
        nom: asString(j['nom'] ?? j['manager_nom'] ?? j['name']) ?? '?',
        pays: asString(j['pays'] ?? j['manager_pays'] ?? j['country']),
      );
}

const Set<String> _paysFrancophones = {
  'france', 'fr', 'belgique', 'belgium', 'be', 'suisse', 'switzerland', 'ch',
  'luxembourg', 'lu', 'monaco', 'mc',
};

/// FR pour les pays francophones (ou pays inconnu), EN pour les autres.
bool estPaysFrancophone(String? pays) {
  if (pays == null) return true;
  return _paysFrancophones.contains(normaliser(pays));
}
