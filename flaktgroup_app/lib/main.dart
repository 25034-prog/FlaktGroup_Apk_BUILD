import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'l10n.dart';
import 'screens/role_select_screen.dart';
import 'services/api_service.dart';
import 'theme.dart';

void main() {
  runApp(FlaktApp(api: ApiService()));
}

/// Point d'entrée : thème, langue (FR/EN) et écran d'accueil.
class FlaktApp extends StatelessWidget {
  const FlaktApp({super.key, required this.api});

  final ApiService api;

  @override
  Widget build(BuildContext context) {
    // Quand la langue change, toute l'application est retraduite.
    return ValueListenableBuilder<Langue>(
      valueListenable: langueCourante,
      builder: (context, langue, _) => MaterialApp(
        title: 'FläktGroup · Jour 1 → Dernier jour',
        debugShowCheckedModeBanner: false,
        theme: construireTheme(),
        locale: Locale(langue.name),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        home: RoleSelectScreen(api: api),
      ),
    );
  }
}
