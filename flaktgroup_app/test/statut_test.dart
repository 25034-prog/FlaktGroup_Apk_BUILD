import 'package:flaktgroup_app/models/dossier.dart';
import 'package:flaktgroup_app/models/historique.dart';
import 'package:flaktgroup_app/models/role.dart';
import 'package:flaktgroup_app/models/statut.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Machine à états', () {
    test('10 étapes dans le bon ordre', () {
      expect(Statut.etapes.map((s) => s.code).toList(), [
        'DEMANDE_CREEE',
        'VERIFICATION_IT',
        'EN_PAUSE_INVESTISSEMENT',
        'MATERIEL_OK',
        'COMPTE_CREE',
        'MANAGER_INFORME',
        'DEPART_DECLARE',
        'EN_SUIVI_MAIL',
        'RAPPEL_ENVOYE',
        'FERME',
      ]);
      expect(Statut.etapes.map((s) => s.numero).toList(),
          List.generate(10, (i) => i + 1));
    });

    test("L'IT démarre la vérification, pas les RH", () {
      final actions = Statut.demandeCreee.actionsPour(Role.it);
      expect(actions.map((t) => t.cible), [Statut.verificationIt]);
      expect(Statut.demandeCreee.actionsPour(Role.rh), isEmpty);
    });

    test('Vérification : matériel OK ou mise en pause', () {
      expect(Statut.verificationIt.actionsPour(Role.it).map((t) => t.cible),
          [Statut.materielOk, Statut.enPauseInvestissement]);
    });

    test('La pause reprend sur MATERIEL_OK', () {
      expect(Statut.enPauseInvestissement.actionsPour(Role.it).single.cible,
          Statut.materielOk);
    });

    test('Seuls les RH déclarent le départ, avec un formulaire', () {
      final action = Statut.managerInforme.actionsPour(Role.rh).single;
      expect(action.cible, Statut.departDeclare);
      expect(action.demandeDepart, isTrue);
      expect(Statut.managerInforme.actionsPour(Role.it), isEmpty);
    });

    test("Le manager n'a jamais d'action", () {
      for (final s in Statut.values) {
        expect(s.actionsPour(Role.manager), isEmpty, reason: s.code);
      }
    });

    test('La fermeture est critique et FERME est final', () {
      expect(Statut.rappelEnvoye.actionsPour(Role.it).single.type, TypeAction.critique);
      expect(Statut.ferme.transitions, isEmpty);
      expect(Statut.ferme.roleAttendu, isNull);
    });

    test('Chaque étape non finale a un rôle attendu', () {
      for (final s in Statut.etapes.where((s) => !s.estFerme)) {
        expect(s.roleAttendu, isNotNull, reason: s.code);
      }
    });

    test('Codes API inconnus ou en minuscules', () {
      expect(Statut.fromCode('materiel_ok'), Statut.materielOk);
      expect(Statut.fromCode('PAS_UN_STATUT'), Statut.inconnu);
      expect(Statut.fromCode(null), Statut.inconnu);
    });
  });

  group('Frise des étapes', () {
    test('Pause non traversée = non nécessaire', () {
      expect(etatEtape(Statut.enPauseInvestissement, Statut.compteCree, {}),
          EtatEtape.ignore);
    });

    test('Pause traversée = faite', () {
      expect(
          etatEtape(Statut.enPauseInvestissement, Statut.compteCree,
              {Statut.enPauseInvestissement}),
          EtatEtape.fait);
    });

    test('Étape courante en pause = bloquée', () {
      expect(etatEtape(Statut.enPauseInvestissement, Statut.enPauseInvestissement, {}),
          EtatEtape.bloque);
    });

    test('En cours / à venir', () {
      expect(etatEtape(Statut.materielOk, Statut.materielOk, {}), EtatEtape.enCours);
      expect(etatEtape(Statut.ferme, Statut.materielOk, {}), EtatEtape.aVenir);
      expect(etatEtape(Statut.ferme, Statut.ferme, {}), EtatEtape.fait);
    });
  });

  group('Lecture du JSON PHP', () {
    test('Nombres envoyés en texte', () {
      final d = Dossier.fromJson({
        'id': '7',
        'nom_employe': 'Emma Martin',
        'poste': 'Ingénieure',
        'manager_id': '3',
        'manager_nom': 'Lars Andersson',
        'manager_pays': 'Suède',
        'statut': 'COMPTE_CREE',
        'email_compte': 'e.martin@flaktgroup.test',
        'date_arrivee': '2026-12-07',
        'date_depart': null,
        'duree_suivi_mail': '30',
        'date_fermeture': '0000-00-00',
      });
      expect(d.id, 7);
      expect(d.managerId, 3);
      expect(d.statut, Statut.compteCree);
      expect(d.dureeSuiviMail, 30);
      expect(d.dateArrivee, DateTime(2026, 12, 7));
      expect(d.dateFermeture, isNull);
      expect(d.managerFrancophone, isFalse);
      expect(d.estSuiviPar(Role.manager), isTrue);
    });

    test('Détail : historique trié du plus récent au plus ancien', () {
      final detail = DossierDetail.fromJson({
        'dossier': {'id': 1, 'nom_employe': 'A', 'poste': 'B', 'statut': 'MATERIEL_OK'},
        'historique': [
          {'action': 'Création', 'statut_apres': 'DEMANDE_CREEE', 'date_action': '2026-12-01 09:00:00'},
          {'action': 'Pause', 'statut_apres': 'EN_PAUSE_INVESTISSEMENT', 'date_action': '2026-12-02 09:00:00'},
          {'action': 'Reçu', 'statut_apres': 'MATERIEL_OK', 'date_action': '2026-12-03 09:00:00'},
        ],
        'notifications': [
          {'message': 'Hello', 'langue': 'en', 'lu': '0'},
        ],
      });
      expect(detail.historique.first.action, 'Reçu');
      expect(detail.statutsVisites, contains(Statut.enPauseInvestissement));
      expect(detail.notifications.single.lu, isFalse);
    });
  });
}
