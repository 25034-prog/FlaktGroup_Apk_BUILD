import 'package:flutter/material.dart';

import '../theme.dart';

/// Carte de filtre cliquable avec compteur (Tous, À traiter, En pause, Fermés).
class FiltreCard extends StatelessWidget {
  const FiltreCard({
    super.key,
    required this.libelle,
    required this.compteur,
    required this.icone,
    required this.couleur,
    required this.selectionne,
    required this.onTap,
    this.miseEnAvant = false,
  });

  final String libelle;
  final int compteur;
  final IconData icone;
  final Color couleur;
  final bool selectionne;
  final VoidCallback onTap;

  /// Bordure orange pour attirer l'œil (ex. « À traiter » non vide).
  final bool miseEnAvant;

  @override
  Widget build(BuildContext context) {
    final couleurTexte = selectionne ? Colors.white : AppColors.texte;
    final couleurBordure =
        selectionne ? couleur : (miseEnAvant ? AppColors.orange : AppColors.bordure);

    return Semantics(
      button: true,
      selected: selectionne,
      label: '$libelle : $compteur',
      excludeSemantics: true,
      onTap: onTap,
      child: Material(
        color: selectionne ? couleur : Colors.white,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 88),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: couleurBordure, width: miseEnAvant || selectionne ? 2 : 1),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Icon(icone, size: 22, color: selectionne ? Colors.white : couleur),
                    const Spacer(),
                    Text(
                      '$compteur',
                      style: TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w800,
                        color: couleurTexte,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  libelle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: selectionne ? Colors.white : AppColors.texteSecondaire,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
