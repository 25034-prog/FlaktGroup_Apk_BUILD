import 'dart:convert';

import 'package:flaktgroup_app/l10n.dart';
import 'package:flaktgroup_app/main.dart';
import 'package:flaktgroup_app/services/api_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

/// Fausse API : 2 dossiers, sans serveur PHP.
ApiService fausseApi() {
  final client = MockClient((requete) async {
    final action = requete.url.queryParameters['action'];
    final corps = switch (action) {
      'dossiers' => [
          {
            'id': 1,
            'nom_employe': 'Emma Martin',
            'poste': 'Ingenieure',
            'manager_id': 5,
            'manager_nom': 'Sophie Leroy',
            'manager_pays': 'France',
            'statut': 'DEMANDE_CREEE',
          },
          {
            'id': 2,
            'nom_employe': 'Nils Berg',
            'poste': 'Technicien',
            'manager_id': 3,
            'manager_nom': 'Lars Andersson',
            'manager_pays': 'Suede',
            'statut': 'MANAGER_INFORME',
          },
        ],
      _ => {'error': 'action inconnue'},
    };
    return http.Response(jsonEncode(corps), 200,
        headers: {'content-type': 'application/json; charset=utf-8'});
  });
  return ApiService(client: client, baseUrl: 'http://test/api.php');
}

void main() {
  setUp(() => langueCourante.value = Langue.fr);

  testWidgets("L'accueil affiche les 3 rôles et leurs compteurs", (tester) async {
    await tester.pumpWidget(FlaktApp(api: fausseApi()));
    await tester.pumpAndSettle();

    expect(find.text('Camille Durand'), findsOneWidget);
    expect(find.text('Karim Benali'), findsOneWidget);
    expect(find.text('Lars Andersson'), findsOneWidget);
    // RH : 1 départ à déclarer ; IT : 1 vérification à lancer.
    expect(find.text('1 à traiter'), findsNWidgets(2));
  });

  testWidgets("L'IT voit l'action qui l'attend sur le tableau de bord", (tester) async {
    await tester.pumpWidget(FlaktApp(api: fausseApi()));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Karim Benali'));
    await tester.pumpAndSettle();

    expect(find.text('Emma Martin'), findsOneWidget);
    expect(find.textContaining('Action attendue de vous'), findsOneWidget);
  });
}
