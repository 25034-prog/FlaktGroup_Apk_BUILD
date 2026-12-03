import 'package:flutter/foundation.dart';

import 'models/manager.dart';

/// Réglages de l'application : c'est le seul fichier à modifier
/// pour pointer vers un autre serveur.
class AppConfig {
  AppConfig._();

  /// Adresse forcée au lancement, prioritaire sur tout le reste :
  /// flutter run --dart-define=API_URL=http://192.168.1.20/flaktgroup/api.php
  static const String _urlForcee = String.fromEnvironment('API_URL');

  /// Adresse de l'API PHP selon la plateforme.
  static String get apiBaseUrl {
    if (_urlForcee.isNotEmpty) return _urlForcee;
    if (kIsWeb) return 'http://localhost/flaktgroup/api.php';
    // Dans l'émulateur Android, « localhost » désigne le téléphone lui-même :
    // 10.0.2.2 est l'adresse du PC qui fait tourner l'émulateur.
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2/flaktgroup/api.php';
    }
    return 'http://localhost/flaktgroup/api.php';
  }

  /// Au-delà de ce délai, on affiche « Le serveur ne répond pas ».
  static const Duration delaiReseau = Duration(seconds: 10);

  /// Managers proposés dans le formulaire si l'API n'expose pas
  /// `?action=managers`. Complétez avec les id réels de votre base MySQL.
  static const List<Manager> managersParDefaut = [
    Manager(id: 3, nom: 'Lars Andersson', pays: 'Suède'),
  ];
}
