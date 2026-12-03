import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/dossier.dart';
import '../models/role.dart';
import '../services/api_service.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/dossier_card.dart';
import '../widgets/etat_vue.dart';
import '../widgets/filtre_card.dart';
import '../widgets/langue_bouton.dart';
import 'dossier_detail_screen.dart';
import 'nouvelle_arrivee_screen.dart';

enum Filtre { tous, aTraiter, pause, fermes }

/// Tableau de bord : filtres avec compteurs, recherche, liste des dossiers.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key, required this.api, required this.role});

  final ApiService api;
  final Role role;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final _recherche = TextEditingController();
  List<Dossier> _dossiers = const [];
  bool _chargement = true;
  Object? _erreur;
  late Filtre _filtre;
  String _requete = '';

  Role get _role => widget.role;

  @override
  void initState() {
    super.initState();
    // Le manager arrive directement sur « Mon équipe ».
    _filtre = _role == Role.manager ? Filtre.aTraiter : Filtre.tous;
    _charger();
  }

  @override
  void dispose() {
    _recherche.dispose();
    super.dispose();
  }

  Future<void> _charger() async {
    try {
      final dossiers = await widget.api.getDossiers();
      if (!mounted) return;
      setState(() {
        _dossiers = dossiers;
        _erreur = null;
        _chargement = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _erreur = e;
        _chargement = false;
      });
    }
  }

  bool _correspond(Dossier d, Filtre f) => switch (f) {
        Filtre.tous => true,
        Filtre.aTraiter =>
          _role == Role.manager ? d.estSuiviPar(_role) : d.statut.estAttenduDe(_role),
        Filtre.pause => d.statut.estPause,
        Filtre.fermes => d.statut.estFerme,
      };

  int _compte(Filtre f) => _dossiers.where((d) => _correspond(d, f)).length;

  /// Dossiers affichés : filtre + recherche, « à traiter » en premier,
  /// fermés en dernier, puis les plus récents d'abord.
  List<Dossier> get _visibles {
    final q = normaliser(_requete);
    int rang(Dossier d) => d.statut.estAttenduDe(_role) ? 0 : (d.statut.estFerme ? 2 : 1);
    return _dossiers
        .where((d) =>
            _correspond(d, _filtre) &&
            (q.isEmpty ||
                normaliser(d.nomEmploye).contains(q) ||
                normaliser(d.poste).contains(q)))
        .toList()
      ..sort((a, b) {
        final r = rang(a).compareTo(rang(b));
        return r != 0 ? r : b.id.compareTo(a.id);
      });
  }

  Future<void> _ouvrirDossier(Dossier d) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => DossierDetailScreen(api: widget.api, role: _role, dossier: d),
      ),
    );
    _charger();
  }

  Future<void> _nouvelleArrivee() async {
    final cree = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => NouvelleArriveeScreen(api: widget.api, dossiers: _dossiers),
      ),
    );
    if (cree == true) _charger();
  }

  @override
  Widget build(BuildContext context) {
    final fr = context.estFr;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            CircleAvatar(
              radius: 18,
              backgroundColor: AppColors.bleu,
              child: Text(
                initiales(_role.personne),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Flexible(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    _role.personne,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  Text(
                    _role.libelle(fr),
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: AppColors.texteSecondaire),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          const LangueBouton(),
          IconButton(
            tooltip: context.tr('actualiser'),
            icon: const Icon(Icons.refresh),
            onPressed: _charger,
          ),
          IconButton(
            tooltip: context.tr('changer_role'),
            icon: const Icon(Icons.swap_horiz),
            onPressed: () => Navigator.of(context).pop(),
          ),
          const SizedBox(width: 4),
        ],
      ),
      floatingActionButton: _role == Role.rh
          ? FloatingActionButton.extended(
              onPressed: _nouvelleArrivee,
              backgroundColor: AppColors.bleu,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.person_add_alt_1),
              label: Text(context.tr('nouvelle_arrivee')),
            )
          : null,
      body: RefreshIndicator(onRefresh: _charger, child: _contenu()),
    );
  }

  Widget _contenu() {
    if (_chargement) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: const [SizedBox(height: 160), EtatChargement()],
      );
    }
    if (_erreur != null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 80),
          EtatErreur(
            erreur: _erreur!,
            onReessayer: () {
              setState(() => _chargement = true);
              _charger();
            },
          ),
        ],
      );
    }

    final visibles = _visibles;
    return LayoutBuilder(
      builder: (context, contraintes) {
        final colonnes = contraintes.maxWidth >= 720 ? 4 : 2;
        return ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
          children: [
            Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 1000),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _grilleFiltres(colonnes),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _recherche,
                      textInputAction: TextInputAction.search,
                      onChanged: (v) => setState(() => _requete = v),
                      decoration: decorationChamp(
                        context.tr('recherche'),
                        icone: Icons.search,
                      ).copyWith(
                        suffixIcon: _requete.isEmpty
                            ? null
                            : IconButton(
                                tooltip: context.tr('effacer'),
                                icon: const Icon(Icons.clear),
                                onPressed: () {
                                  _recherche.clear();
                                  setState(() => _requete = '');
                                },
                              ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        context.tr('resultats', {'n': visibles.length}),
                        style: const TextStyle(
                          color: AppColors.texteSecondaire,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (visibles.isEmpty)
                      EtatVide(message: context.tr('aucun_dossier'), icone: Icons.search_off)
                    else
                      for (final d in visibles)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: DossierCard(
                            dossier: d,
                            role: _role,
                            onTap: () => _ouvrirDossier(d),
                          ),
                        ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _grilleFiltres(int colonnes) {
    final filtres = <(Filtre, String, IconData, Color)>[
      (Filtre.tous, context.tr('filtre_tous'), Icons.folder_open, AppColors.bleu),
      (
        Filtre.aTraiter,
        context.tr(_role == Role.manager ? 'filtre_equipe' : 'filtre_a_traiter'),
        _role == Role.manager ? Icons.groups : Icons.bolt,
        AppColors.orangeTexte,
      ),
      (Filtre.pause, context.tr('filtre_pause'), Icons.pause_circle, AppColors.orangeTexte),
      (Filtre.fermes, context.tr('filtre_fermes'), Icons.lock, AppColors.vert),
    ];

    final cartes = [
      for (final (filtre, libelle, icone, couleur) in filtres)
        FiltreCard(
          libelle: libelle,
          compteur: _compte(filtre),
          icone: icone,
          couleur: couleur,
          selectionne: _filtre == filtre,
          miseEnAvant:
              filtre == Filtre.aTraiter && _role != Role.manager && _compte(filtre) > 0,
          onTap: () => setState(() => _filtre = filtre),
        ),
    ];

    return Column(
      children: [
        for (var i = 0; i < cartes.length; i += colonnes)
          Padding(
            padding: EdgeInsets.only(top: i == 0 ? 0 : 12),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var j = i; j < i + colonnes && j < cartes.length; j++) ...[
                    if (j > i) const SizedBox(width: 12),
                    Expanded(child: cartes[j]),
                  ],
                ],
              ),
            ),
          ),
      ],
    );
  }
}
