import 'role.dart';

/// Les 10 statuts du cycle de vie, dans l'ordre.
///
/// C'est LE fichier qui décrit le règlement du parcours : qui agit à
/// quelle étape et vers quelle étape on peut aller (voir [machineAEtats]).
enum Statut {
  demandeCreee('DEMANDE_CREEE', 1, 'Demande créée', 'Request created'),
  verificationIt(
      'VERIFICATION_IT', 2, 'Vérification du matériel', 'Hardware check'),
  enPauseInvestissement('EN_PAUSE_INVESTISSEMENT', 3,
      'En pause – investissement', 'On hold – investment'),
  materielOk('MATERIEL_OK', 4, 'Matériel OK', 'Hardware ready'),
  compteCree('COMPTE_CREE', 5, 'Compte créé', 'Account created'),
  managerInforme('MANAGER_INFORME', 6, 'Manager informé', 'Manager informed'),
  departDeclare('DEPART_DECLARE', 7, 'Départ déclaré', 'Departure declared'),
  enSuiviMail('EN_SUIVI_MAIL', 8, 'Boîte mail en suivi', 'Mailbox monitoring'),
  rappelEnvoye('RAPPEL_ENVOYE', 9, 'Rappel envoyé', 'Reminder sent'),
  ferme('FERME', 10, 'Fermé – dossier terminé', 'Closed – file completed'),

  /// Code reçu de l'API qui ne fait pas partie des 10 statuts.
  inconnu('INCONNU', 0, 'Statut inconnu', 'Unknown status');

  const Statut(this.code, this.numero, this.libelleFr, this.libelleEn);

  /// Code exact utilisé par l'API (`statut`, `nouveau_statut`).
  final String code;

  /// Numéro de l'étape, de 1 à 10.
  final int numero;
  final String libelleFr;
  final String libelleEn;

  static const int nombreEtapes = 10;

  /// Les 10 vraies étapes, sans [inconnu].
  static List<Statut> get etapes => values.where((s) => s != inconnu).toList();

  static Statut fromCode(String? code) {
    final c = code?.trim().toUpperCase();
    for (final s in values) {
      if (s.code == c) return s;
    }
    return inconnu;
  }

  String libelle(bool fr) => fr ? libelleFr : libelleEn;
  bool get estPause => this == enPauseInvestissement;
  bool get estFerme => this == ferme;
  double get progression => numero / nombreEtapes;

  /// Toutes les transitions possibles depuis ce statut.
  List<Transition> get transitions => machineAEtats[this] ?? const [];

  /// Rôle qui doit agir maintenant (null si le dossier est terminé).
  Role? get roleAttendu => transitions.isEmpty ? null : transitions.first.role;

  bool estAttenduDe(Role role) => transitions.any((t) => t.role == role);

  /// Boutons à afficher pour ce rôle : la seule source de vérité de l'UI.
  List<Transition> actionsPour(Role role) =>
      transitions.where((t) => t.role == role).toList();
}

/// Apparence du bouton : normale (bleu), alternative (orange), critique (rouge).
enum TypeAction { normale, alternative, critique }

/// Un passage d'un statut à un autre, réservé à un rôle.
class Transition {
  const Transition({
    required this.cible,
    required this.role,
    required this.boutonFr,
    required this.boutonEn,
    required this.aideFr,
    required this.aideEn,
    this.type = TypeAction.normale,
    this.demandeDepart = false,
  });

  final Statut cible;
  final Role role;
  final String boutonFr;
  final String boutonEn;
  final String aideFr;
  final String aideEn;
  final TypeAction type;

  /// Vrai pour « Déclarer le départ » : il faut une date et une durée.
  final bool demandeDepart;

  String bouton(bool fr) => fr ? boutonFr : boutonEn;
  String aide(bool fr) => fr ? aideFr : aideEn;
}

/// La machine à états, exactement comme dans le cahier des charges.
const Map<Statut, List<Transition>> machineAEtats = {
  Statut.demandeCreee: [
    Transition(
      cible: Statut.verificationIt,
      role: Role.it,
      boutonFr: 'Commencer la vérification du matériel',
      boutonEn: 'Start the hardware check',
      aideFr: 'Contrôler la disponibilité du poste et des équipements.',
      aideEn: 'Check that the workstation and equipment are available.',
    ),
  ],
  Statut.verificationIt: [
    Transition(
      cible: Statut.materielOk,
      role: Role.it,
      boutonFr: 'Matériel disponible',
      boutonEn: 'Hardware available',
      aideFr: 'Tout le matériel est prêt pour le jour 1.',
      aideEn: 'All the hardware is ready for day 1.',
    ),
    Transition(
      cible: Statut.enPauseInvestissement,
      role: Role.it,
      boutonFr: "Matériel indisponible : lancer une demande d'investissement",
      boutonEn: 'Hardware unavailable: start an investment request',
      aideFr: "Le dossier est mis en pause jusqu'à la réception du matériel.",
      aideEn: 'The file is put on hold until the hardware arrives.',
      type: TypeAction.alternative,
    ),
  ],
  Statut.enPauseInvestissement: [
    Transition(
      cible: Statut.materielOk,
      role: Role.it,
      boutonFr: 'Matériel reçu : reprendre le dossier',
      boutonEn: 'Hardware received: resume the file',
      aideFr: "Le dossier reprend là où il s'était arrêté.",
      aideEn: 'The file resumes where it stopped.',
    ),
  ],
  Statut.materielOk: [
    Transition(
      cible: Statut.compteCree,
      role: Role.it,
      boutonFr: 'Créer le compte',
      boutonEn: 'Create the account',
      aideFr:
          "Génère l'email p.nom@flaktgroup.test et ouvre l'accès aux applications externes.",
      aideEn:
          'Generates the p.name@flaktgroup.test email and opens external applications access.',
    ),
  ],
  Statut.compteCree: [
    Transition(
      cible: Statut.managerInforme,
      role: Role.it,
      boutonFr: 'Envoyer le récapitulatif au manager',
      boutonEn: 'Send the summary to the manager',
      aideFr: 'Message en français ou en anglais selon le pays du manager.',
      aideEn: "Message in French or English depending on the manager's country.",
    ),
  ],
  Statut.managerInforme: [
    Transition(
      cible: Statut.departDeclare,
      role: Role.rh,
      boutonFr: 'Déclarer le départ',
      boutonEn: 'Declare the departure',
      aideFr: 'Indiquez la date de départ et la durée de suivi de la boîte mail.',
      aideEn: 'Enter the leaving date and the mailbox monitoring duration.',
      demandeDepart: true,
    ),
  ],
  Statut.departDeclare: [
    Transition(
      cible: Statut.enSuiviMail,
      role: Role.it,
      boutonFr: 'Démarrer le suivi de la boîte mail',
      boutonEn: 'Start mailbox monitoring',
      aideFr: 'Les messages reçus après le départ sont surveillés.',
      aideEn: 'Emails received after the departure are monitored.',
    ),
  ],
  Statut.enSuiviMail: [
    Transition(
      cible: Statut.rappelEnvoye,
      role: Role.it,
      boutonFr: 'Envoyer les rappels IT + manager avant fermeture',
      boutonEn: 'Send IT + manager reminders before closure',
      aideFr: "Prévient l'IT et le manager que la fermeture approche.",
      aideEn: 'Warns IT and the manager that closure is near.',
    ),
  ],
  Statut.rappelEnvoye: [
    Transition(
      cible: Statut.ferme,
      role: Role.it,
      boutonFr: 'Fermer définitivement le compte',
      boutonEn: 'Permanently close the account',
      aideFr: "Coupe l'accès aux applications externes. Action irréversible.",
      aideEn: 'Revokes external applications access. Irreversible.',
      type: TypeAction.critique,
    ),
  ],
};

/// État d'une étape dans la frise visuelle.
enum EtatEtape { fait, enCours, bloque, aVenir, ignore }

/// Calcule l'état d'une [etape] sachant le statut [actuel] du dossier
/// et les statuts déjà traversés ([visites], lus dans l'historique).
/// La pause (étape 3) est un détour : si on ne l'a pas traversée,
/// elle est « non nécessaire ».
EtatEtape etatEtape(Statut etape, Statut actuel, Set<Statut> visites) {
  final pauseEvitee = etape.estPause && !visites.contains(etape);
  if (actuel.estFerme) {
    return pauseEvitee ? EtatEtape.ignore : EtatEtape.fait;
  }
  if (etape == actuel) {
    return actuel.estPause ? EtatEtape.bloque : EtatEtape.enCours;
  }
  if (etape.numero < actuel.numero) {
    return pauseEvitee ? EtatEtape.ignore : EtatEtape.fait;
  }
  return EtatEtape.aVenir;
}
