import 'package:intl/intl.dart';

/// Petits outils partagés : recherche sans accents et formatage des dates.

const Map<String, String> _accents = {
  'à': 'a', 'â': 'a', 'ä': 'a', 'á': 'a', 'å': 'a', 'ã': 'a',
  'ç': 'c',
  'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e',
  'î': 'i', 'ï': 'i', 'í': 'i', 'ì': 'i',
  'ô': 'o', 'ö': 'o', 'ó': 'o', 'ò': 'o', 'ø': 'o', 'õ': 'o',
  'ù': 'u', 'û': 'u', 'ü': 'u', 'ú': 'u',
  'ÿ': 'y', 'ñ': 'n', 'æ': 'ae', 'œ': 'oe',
};

/// Met en minuscules et retire les accents : « Ingénieure » → « ingenieure ».
String normaliser(String texte) {
  final buffer = StringBuffer();
  for (final c in texte.toLowerCase().trim().split('')) {
    buffer.write(_accents[c] ?? c);
  }
  return buffer.toString();
}

/// Initiales d'un nom : « Camille Durand » → « CD ».
String initiales(String nom) {
  final parties = nom.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
  if (parties.isEmpty) return '?';
  return parties.take(2).map((p) => p[0].toUpperCase()).join();
}

/// Date affichée à l'écran : 07/12/2026.
String formatDate(DateTime? date) =>
    date == null ? '—' : DateFormat('dd/MM/yyyy').format(date);

/// Date + heure si l'heure est connue : 07/12/2026 14:32.
String formatDateHeure(DateTime? date) {
  if (date == null) return '—';
  if (date.hour == 0 && date.minute == 0 && date.second == 0) {
    return formatDate(date);
  }
  return DateFormat('dd/MM/yyyy HH:mm').format(date);
}

/// Date envoyée à l'API PHP : 2026-12-07.
String dateApi(DateTime date) => DateFormat('yyyy-MM-dd').format(date);

/// Supprime l'heure d'une date.
DateTime dateSeule(DateTime date) => DateTime(date.year, date.month, date.day);
