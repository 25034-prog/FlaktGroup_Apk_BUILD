import 'package:flutter/material.dart';

import '../theme.dart';

/// Bloc blanc arrondi avec un titre facultatif (titre annoncé comme
/// en-tête aux lecteurs d'écran).
class SectionCarte extends StatelessWidget {
  const SectionCarte({
    super.key,
    required this.child,
    this.titre,
    this.icone,
    this.couleurBordure,
  });

  final Widget child;
  final String? titre;
  final IconData? icone;
  final Color? couleurBordure;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: couleurBordure ?? AppColors.bordure,
          width: couleurBordure == null ? 1 : 2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (titre != null) ...[
            Semantics(
              header: true,
              child: Row(
                children: [
                  if (icone != null) ...[
                    Icon(icone, color: AppColors.bleu, size: 22),
                    const SizedBox(width: 8),
                  ],
                  Expanded(
                    child: Text(
                      titre!,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: AppColors.texte,
                          ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          child,
        ],
      ),
    );
  }
}
