import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/dossier.dart';
import '../models/role.dart';
import '../services/api_service.dart';
import '../theme.dart';
import '../widgets/langue_bouton.dart';
import 'dashboard_screen.dart';

/// Écran d'accueil : choix du rôle en un clic (démo jury, sans mot de passe).
class RoleSelectScreen extends StatefulWidget {
  const RoleSelectScreen({super.key, required this.api});

  final ApiService api;

  @override
  State<RoleSelectScreen> createState() => _RoleSelectScreenState();
}

class _RoleSelectScreenState extends State<RoleSelectScreen> {
  List<Dossier>? _dossiers;
  bool _erreur = false;

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    try {
      final dossiers = await widget.api.getDossiers();
      if (!mounted) return;
      setState(() {
        _dossiers = dossiers;
        _erreur = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _erreur = true);
    }
  }

  /// RH / IT : dossiers qui attendent leur action.
  /// Manager : dossiers en cours dans son équipe.
  int? _compteur(Role role) {
    final dossiers = _dossiers;
    if (dossiers == null) return null;
    if (role == Role.manager) {
      return dossiers.where((d) => d.estSuiviPar(role) && !d.statut.estFerme).length;
    }
    return dossiers.where((d) => d.statut.estAttenduDe(role)).length;
  }

  Future<void> _ouvrir(Role role) async {
    // Lars travaille en Suède : interface en anglais par défaut.
    langueCourante.value = role == Role.manager ? Langue.en : Langue.fr;
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => DashboardScreen(api: widget.api, role: role)),
    );
    _charger();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _charger,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(24),
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Align(alignment: Alignment.centerRight, child: LangueBouton()),
                      const SizedBox(height: 8),
                      Container(
                        width: 64,
                        height: 64,
                        decoration: BoxDecoration(
                          color: AppColors.bleu,
                          borderRadius: BorderRadius.circular(18),
                        ),
                        child: const Icon(Icons.sync_alt, color: Colors.white, size: 34),
                      ),
                      const SizedBox(height: 16),
                      Semantics(
                        header: true,
                        child: Text(
                          context.tr('app_titre'),
                          style: theme.textTheme.headlineMedium?.copyWith(
                            fontWeight: FontWeight.w800,
                            color: AppColors.texte,
                          ),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        context.tr('app_sous_titre'),
                        style: theme.textTheme.titleMedium
                            ?.copyWith(color: AppColors.texteSecondaire),
                      ),
                      const SizedBox(height: 32),
                      Semantics(
                        header: true,
                        child: Text(
                          context.tr('choisir_role'),
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: AppColors.texte,
                          ),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        context.tr('choisir_role_aide'),
                        style: const TextStyle(color: AppColors.texteSecondaire),
                      ),
                      const SizedBox(height: 16),
                      for (final role in Role.values)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: _CarteRole(
                            role: role,
                            compteur: _compteur(role),
                            onTap: () => _ouvrir(role),
                          ),
                        ),
                      if (_erreur)
                        Row(
                          children: [
                            const Icon(Icons.cloud_off, size: 18, color: AppColors.rouge),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                context.tr('compteurs_indispo'),
                                style: const TextStyle(color: AppColors.rouge),
                              ),
                            ),
                          ],
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CarteRole extends StatelessWidget {
  const _CarteRole({required this.role, required this.compteur, required this.onTap});

  final Role role;
  final int? compteur;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fr = context.estFr;
    final (icone, description) = switch (role) {
      Role.rh => (Icons.groups, context.tr('role_rh_desc')),
      Role.it => (Icons.computer, context.tr('role_it_desc')),
      Role.manager => (Icons.supervisor_account, context.tr('role_manager_desc')),
    };

    final n = compteur;
    String? texteBadge;
    var enAttente = false;
    if (n != null) {
      if (role == Role.manager) {
        texteBadge = context.tr('badge_equipe', {'n': n});
      } else if (n > 0) {
        texteBadge = context.tr('badge_a_traiter', {'n': n});
        enAttente = true;
      } else {
        texteBadge = context.tr('badge_rien');
      }
    }

    return Semantics(
      button: true,
      label: [role.personne, role.libelle(fr), description, if (texteBadge != null) texteBadge]
          .join(', '),
      excludeSemantics: true,
      onTap: onTap,
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: enAttente ? AppColors.orange : AppColors.bordure,
                width: enAttente ? 2 : 1,
              ),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: AppColors.bleuClair,
                  child: Icon(icone, color: AppColors.bleu, size: 28),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        role.personne,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: AppColors.texte,
                        ),
                      ),
                      Text(
                        role.libelle(fr),
                        style: const TextStyle(
                          color: AppColors.bleu,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        description,
                        style: const TextStyle(color: AppColors.texteSecondaire, fontSize: 13),
                      ),
                      if (texteBadge != null) ...[
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: enAttente ? AppColors.orangeClair : AppColors.grisClair,
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(
                              color: enAttente ? AppColors.orange : AppColors.bordure,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                enAttente ? Icons.notifications_active : Icons.info_outline,
                                size: 16,
                                color: enAttente
                                    ? AppColors.orangeTexte
                                    : AppColors.texteSecondaire,
                              ),
                              const SizedBox(width: 6),
                              Flexible(
                                child: Text(
                                  texteBadge,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: enAttente
                                        ? AppColors.orangeTexte
                                        : AppColors.texteSecondaire,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right, color: AppColors.gris),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
