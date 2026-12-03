/// Lecture tolérante du JSON envoyé par PHP/MySQL, qui renvoie souvent
/// les nombres et booléens sous forme de texte ("3", "1", "0").

int? asInt(dynamic v) {
  if (v == null) return null;
  if (v is int) return v;
  if (v is num) return v.toInt();
  return int.tryParse(v.toString().trim());
}

String? asString(dynamic v) {
  if (v == null) return null;
  final s = v.toString().trim();
  return s.isEmpty ? null : s;
}

bool asBool(dynamic v) {
  if (v is bool) return v;
  if (v is num) return v != 0;
  final s = v?.toString().trim().toLowerCase();
  return s == 'true' || s == '1' || s == 'yes' || s == 'oui';
}

/// Accepte « 2026-12-07 » et « 2026-12-07 14:32:00 » ; ignore « 0000-00-00 ».
DateTime? asDate(dynamic v) {
  final s = asString(v);
  if (s == null || s.startsWith('0000')) return null;
  return DateTime.tryParse(s);
}

/// Transforme une liste JSON en liste de Map, en ignorant ce qui n'en est pas.
List<Map<String, dynamic>> listeDeMaps(dynamic v) {
  if (v is! List) return const [];
  return v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
}
