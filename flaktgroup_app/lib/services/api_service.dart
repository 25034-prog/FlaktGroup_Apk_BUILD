import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config.dart';
import '../models/acces.dart';
import '../models/dossier.dart';
import '../models/historique.dart';
import '../models/json_utils.dart';
import '../models/manager.dart';
import '../models/role.dart';
import '../models/statut.dart';
import '../utils.dart';

/// Erreur lisible par l'utilisateur. [cle] est une clé de traduction
/// (voir l10n.dart) et [detail] le message éventuel du serveur PHP.
class ApiException implements Exception {
  const ApiException(this.cle, [this.detail]);

  final String cle;
  final String? detail;

  @override
  String toString() => 'ApiException($cle${detail == null ? '' : ': $detail'})';
}

/// Seul point de contact entre l'application et l'API PHP/MySQL.
/// Les écrans ne font jamais d'appel HTTP eux-mêmes.
class ApiService {
  ApiService({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        baseUrl = baseUrl ?? AppConfig.apiBaseUrl;

  final http.Client _client;
  final String baseUrl;

  // ---------------------------------------------------------------------
  // Endpoints
  // ---------------------------------------------------------------------

  /// GET ?action=dossiers
  Future<List<Dossier>> getDossiers() async {
    final json = await _get('dossiers');
    return _extraireListe(json, const ['dossiers', 'data'])
        .map(Dossier.fromJson)
        .toList();
  }

  /// GET ?action=dossier_detail&id=…
  Future<DossierDetail> getDossierDetail(int id) async {
    final json = await _get('dossier_detail', {'id': '$id'});
    if (json is! Map) throw const ApiException('err_format');
    var map = Map<String, dynamic>.from(json);
    if (map['data'] is Map) map = Map<String, dynamic>.from(map['data'] as Map);
    return DossierDetail.fromJson(map);
  }

  /// POST ?action=creer (rôle RH). Renvoie l'id créé si l'API le donne.
  Future<int?> creerDossier({
    required String nomEmploye,
    required String poste,
    required int managerId,
    required DateTime dateArrivee,
  }) async {
    final json = await _post('creer', {
      'nom_employe': nomEmploye,
      'poste': poste,
      'manager_id': managerId,
      'date_arrivee': dateApi(dateArrivee),
    });
    return json is Map ? asInt(json['id'] ?? json['dossier_id']) : null;
  }

  /// POST ?action=etape&id=… : fait avancer le dossier.
  Future<void> changerEtape({
    required int id,
    required Statut nouveauStatut,
    required Role role,
    DateTime? dateDepart,
    int? dureeSuiviMail,
  }) async {
    await _post(
      'etape',
      {
        'nouveau_statut': nouveauStatut.code,
        'role': role.code,
        if (dateDepart != null) 'date_depart': dateApi(dateDepart),
        if (dureeSuiviMail != null) 'duree_suivi_mail': dureeSuiviMail,
      },
      {'id': '$id'},
    );
  }

  /// GET ?action=acces&id=… : endpoint transversal (accès OUVERT/BLOQUÉ).
  Future<AccesInfo> getAcces(int id) async {
    final json = await _get('acces', {'id': '$id'});
    if (json is! Map) throw const ApiException('err_format');
    return AccesInfo.fromJson(Map<String, dynamic>.from(json));
  }

  /// GET ?action=managers : optionnel. Si l'API ne le connaît pas, renvoie
  /// une liste vide et le formulaire utilise config.dart + les dossiers.
  Future<List<Manager>> getManagers() async {
    try {
      final json = await _get('managers');
      return _extraireListe(json, const ['managers', 'data'])
          .map(Manager.fromJson)
          .where((m) => m.id > 0)
          .toList();
    } on ApiException {
      return const [];
    }
  }

  // ---------------------------------------------------------------------
  // Mécanique HTTP commune
  // ---------------------------------------------------------------------

  Uri _uri(String action, Map<String, String> params) {
    final base = Uri.parse(baseUrl);
    return base.replace(queryParameters: {
      ...base.queryParameters,
      'action': action,
      ...params,
    });
  }

  // Pas de Content-Type sur les GET : évite une requête CORS « preflight ».
  Future<dynamic> _get(String action, [Map<String, String> params = const {}]) =>
      _envoyer(() => _client.get(
            _uri(action, params),
            headers: const {'Accept': 'application/json'},
          ));

  Future<dynamic> _post(String action, Map<String, dynamic> corps,
          [Map<String, String> params = const {}]) =>
      _envoyer(() => _client.post(
            _uri(action, params),
            headers: const {
              'Accept': 'application/json',
              'Content-Type': 'application/json; charset=utf-8',
            },
            body: jsonEncode(corps),
          ));

  Future<dynamic> _envoyer(Future<http.Response> Function() requete) async {
    final http.Response reponse;
    try {
      reponse = await requete().timeout(AppConfig.delaiReseau);
    } on TimeoutException {
      throw const ApiException('err_timeout');
    } on http.ClientException catch (e) {
      throw ApiException('err_reseau', e.message);
    } catch (e) {
      throw ApiException('err_reseau', e.toString());
    }

    final texte = utf8.decode(reponse.bodyBytes, allowMalformed: true);
    dynamic json;
    if (texte.trim().isNotEmpty) {
      try {
        json = jsonDecode(texte);
      } on FormatException {
        // Typiquement : une erreur PHP affichée en HTML.
        throw ApiException(
          reponse.statusCode >= 400 ? 'err_serveur' : 'err_format',
          _extrait(texte),
        );
      }
    }

    final message = _messageErreur(json);
    if (reponse.statusCode >= 400) {
      throw ApiException('err_serveur', message ?? 'HTTP ${reponse.statusCode}');
    }
    if (message != null) throw ApiException('err_refus', message);
    return json;
  }

  /// Cherche un message d'erreur dans une réponse JSON :
  /// {"error": "..."}, {"erreur": "..."} ou {"success": false, "message": "..."}.
  static String? _messageErreur(dynamic json) {
    if (json is! Map) return null;
    final erreur = json['error'] ?? json['erreur'];
    if (erreur != null && erreur != false && erreur.toString().isNotEmpty) {
      if (erreur == true) return asString(json['message']) ?? 'Erreur';
      return erreur.toString();
    }
    final succes = json['success'] ?? json['succes'] ?? json['ok'];
    if (succes == false || succes == 0 || succes == 'false') {
      return asString(json['message']) ?? 'Requête refusée';
    }
    return null;
  }

  static List<Map<String, dynamic>> _extraireListe(dynamic json, List<String> cles) {
    if (json is List) return listeDeMaps(json);
    if (json is Map) {
      for (final cle in cles) {
        if (json[cle] is List) return listeDeMaps(json[cle]);
      }
    }
    throw const ApiException('err_format');
  }

  static String _extrait(String texte) {
    final s = texte
        .replaceAll(RegExp(r'<[^>]*>'), ' ')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
    return s.length > 160 ? '${s.substring(0, 160)}…' : s;
  }
}
