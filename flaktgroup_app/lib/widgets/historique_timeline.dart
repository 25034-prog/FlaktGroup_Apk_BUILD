import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/historique.dart';
import '../theme.dart';
import '../utils.dart';
import 'statut_badge.dart';

/// Timeline verticale de l'historique, de la plus récente à la plus ancienne.
class HistoriqueTimeline extends StatelessWidget {
  const HistoriqueTimeline({super.key, required this.evenements});

  final List<EvenementHistorique> evenements;

  @override
  Widget build(BuildContext context) {
    if (evenements.isEmpty) {
      return Text(
        context.tr('historique_vide'),
        style: const TextStyle(color: AppColors.texteSecondaire),
      );
    }
    return Column(
      children: [
        for (var i = 0; i < evenements.length; i++)
          _Ligne(
            evenement: evenements[i],
            premier: i == 0,
            dernier: i == evenements.length - 1,
          ),
      ],
    );
  }
}

class _Ligne extends StatelessWidget {
  const _Ligne({required this.evenement, required this.premier, required this.dernier});

  final EvenementHistorique evenement;
  final bool premier;
  final bool dernier;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 24,
            child: Column(
              children: [
                const SizedBox(height: 4),
                Container(
                  width: premier ? 14 : 10,
                  height: premier ? 14 : 10,
                  decoration: BoxDecoration(
                    color: premier ? AppColors.bleu : AppColors.gris,
                    shape: BoxShape.circle,
                  ),
                ),
                if (!dernier)
                  Expanded(child: Container(width: 2, color: AppColors.bordure)),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: dernier ? 0 : 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    evenement.action,
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: premier ? FontWeight.w700 : FontWeight.w600,
                      color: AppColors.texte,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      StatutBadge(statut: evenement.statutApres, compact: true),
                      Text(
                        formatDateHeure(evenement.date),
                        style: const TextStyle(fontSize: 13, color: AppColors.texteSecondaire),
                      ),
                      if (evenement.auteur != null)
                        Text(
                          '· ${evenement.auteur}',
                          style: const TextStyle(fontSize: 13, color: AppColors.texteSecondaire),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
