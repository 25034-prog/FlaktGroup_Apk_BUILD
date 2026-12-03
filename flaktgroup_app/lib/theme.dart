import 'package:flutter/material.dart';

import 'models/statut.dart';

/// Charte graphique de l'application.
class AppColors {
  AppColors._();

  static const fond = Color(0xFFF8FAFC);
  static const bleu = Color(0xFF0B4F8A);
  static const bleuClair = Color(0xFFE3EDF7);
  static const vert = Color(0xFF1B6E3C);
  static const vertClair = Color(0xFFE3F1E8);
  static const orange = Color(0xFFFF9800);
  static const orangeClair = Color(0xFFFFF4CC);

  /// L'orange #FF9800 n'est pas assez contrasté pour du texte : on utilise
  /// ce brun-orangé pour les textes et icônes sur fond clair (> 7:1).
  static const orangeTexte = Color(0xFF7A4100);
  static const rouge = Color(0xFFB42318);
  static const rougeClair = Color(0xFFFDECEA);
  static const texte = Color(0xFF0F172A);
  static const texteSecondaire = Color(0xFF475569);
  static const bordure = Color(0xFFE2E8F0);
  static const grisClair = Color(0xFFF1F5F9);
  static const gris = Color(0xFF94A3B8);
}

/// Couleurs d'un statut : fond du badge, texte, accent (bordures, barres).
class StyleStatut {
  const StyleStatut(this.fond, this.texte, this.accent);
  final Color fond;
  final Color texte;
  final Color accent;
}

StyleStatut styleStatut(Statut statut) {
  if (statut.estFerme) {
    return const StyleStatut(AppColors.vertClair, AppColors.vert, AppColors.vert);
  }
  if (statut.estPause) {
    return const StyleStatut(
        AppColors.orangeClair, AppColors.orangeTexte, AppColors.orange);
  }
  if (statut == Statut.inconnu) {
    return const StyleStatut(
        AppColors.grisClair, AppColors.texteSecondaire, AppColors.gris);
  }
  return const StyleStatut(AppColors.bleuClair, AppColors.bleu, AppColors.bleu);
}

ThemeData construireTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: AppColors.bleu).copyWith(
    primary: AppColors.bleu,
    onPrimary: Colors.white,
    secondary: AppColors.vert,
    onSecondary: Colors.white,
    tertiary: AppColors.orange,
    surface: Colors.white,
    onSurface: AppColors.texte,
    error: AppColors.rouge,
  );
  final forme = RoundedRectangleBorder(borderRadius: BorderRadius.circular(12));
  const padding = EdgeInsets.symmetric(horizontal: 20, vertical: 14);
  const texteBouton = TextStyle(fontWeight: FontWeight.w600, fontSize: 15);

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: AppColors.fond,
    // Zones cliquables d'au moins 48 px (accessibilité).
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 48),
        padding: padding,
        shape: forme,
        textStyle: texteBouton,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        padding: padding,
        shape: forme,
        textStyle: texteBouton,
      ),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}

/// Style commun des champs de formulaire.
InputDecoration decorationChamp(String label, {IconData? icone, String? aide}) {
  return InputDecoration(
    labelText: label,
    helperText: aide,
    prefixIcon: icone == null ? null : Icon(icone),
    filled: true,
    fillColor: Colors.white,
    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: const BorderSide(color: AppColors.bordure),
    ),
  );
}
