import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/dossier.dart';
import '../models/role.dart';
import '../theme.dart';
import '../utils.dart';
import 'statut_badge.dart';

/// Carte d'un dossier dans la liste du tableau de bord.
class DossierCard extends StatelessWidget {
  const DossierCard({
    super.key,
    required this.dossier,
    required this.role,
    required this.onTap,
  });

  final Dossier dossier;
  final Role role;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fr = context.estFr;
    final statut = dossier.statut;
    final actions = statut.actionsPour(role);
    final attendu = actions.isNotEmpty;
    final roleAttendu = statut.roleAttendu;

    final resume = [
      dossier.nomEmploye,
      dossier.poste,
      statut.libelle(fr),
      context.tr('etape_x', {'n': statut.numero}),
      if (attendu) context.tr('action_attendue_vous'),
    ].join(', ');

    return Semantics(
      button: true,
      label: resume,
      excludeSemantics: true,
      onTap: onTap,
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: attendu ? AppColors.orange : AppColors.bordure,
                width: attendu ? 2 : 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 22,
                      backgroundColor: AppColors.bleuClair,
                      child: Text(
                        initiales(dossier.nomEmploye),
                        style: const TextStyle(
                          color: AppColors.bleu,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            dossier.nomEmploye,
                            style: const TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                              color: AppColors.texte,
                            ),
                          ),
                          Text(
                            dossier.poste,
                            style: const TextStyle(
                              fontSize: 14,
                              color: AppColors.texteSecondaire,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Icon(Icons.chevron_right, color: AppColors.gris),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    StatutBadge(statut: statut, codeBrut: dossier.statutCode),
                    if (dossier.managerNom != null)
                      Text(
                        '${context.tr('manager_label')} : ${dossier.managerNom}',
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppColors.texteSecondaire,
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                BarreProgression(statut: statut),
                const SizedBox(height: 12),
                if (attendu)
                  _Bandeau(
                    icone: Icons.bolt,
                    fond: AppColors.orangeClair,
                    bordure: AppColors.orange,
                    couleur: AppColors.orangeTexte,
                    texte:
                        '${context.tr('action_attendue_vous')} · ${actions.first.bouton(fr)}',
                  )
                else if (statut.estFerme)
                  _Bandeau(
                    icone: Icons.verified,
                    fond: AppColors.vertClair,
                    bordure: AppColors.vertClair,
                    couleur: AppColors.vert,
                    texte: context.tr('dossier_termine'),
                  )
                else if (roleAttendu != null)
                  _Bandeau(
                    icone: Icons.hourglass_top,
                    fond: AppColors.grisClair,
                    bordure: AppColors.grisClair,
                    couleur: AppColors.texteSecondaire,
                    texte: context.tr('en_attente_de', {'role': roleAttendu.court(fr)}),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Bandeau extends StatelessWidget {
  const _Bandeau({
    required this.icone,
    required this.fond,
    required this.bordure,
    required this.couleur,
    required this.texte,
  });

  final IconData icone;
  final Color fond;
  final Color bordure;
  final Color couleur;
  final String texte;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: fond,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: bordure),
      ),
      child: Row(
        children: [
          Icon(icone, size: 20, color: couleur),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              texte,
              style: TextStyle(color: couleur, fontWeight: FontWeight.w700, fontSize: 14),
            ),
          ),
        ],
      ),
    );
  }
}
