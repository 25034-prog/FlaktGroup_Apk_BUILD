/// Les 3 rôles de démonstration, sélectionnables en un clic sur l'accueil.
enum Role {
  rh(code: 'RH', personne: 'Camille Durand', pays: 'France'),
  it(code: 'IT', personne: 'Karim Benali', pays: 'France'),
  manager(
    code: 'MANAGER',
    personne: 'Lars Andersson',
    pays: 'Suède',
    managerId: 3,
  );

  const Role({
    required this.code,
    required this.personne,
    required this.pays,
    this.managerId,
  });

  /// Valeur envoyée à l'API dans le champ "role".
  final String code;
  final String personne;
  final String pays;

  /// Pour le rôle MANAGER : son id dans la table des managers.
  final int? managerId;

  String libelle(bool fr) => switch (this) {
        Role.rh => fr ? 'Ressources humaines' : 'Human resources',
        Role.it => fr ? 'Informatique (IT)' : 'IT department',
        Role.manager => 'Manager',
      };

  /// Libellé court : « RH », « IT », « Manager ».
  String court(bool fr) => switch (this) {
        Role.rh => fr ? 'RH' : 'HR',
        Role.it => 'IT',
        Role.manager => 'Manager',
      };
}
