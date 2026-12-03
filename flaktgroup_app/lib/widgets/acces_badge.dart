import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/acces.dart';
import '../theme.dart';
import 'etat_vue.dart';

/// Badge « Accès Applications Externes : OUVERT / BLOQUÉ », alimenté par
/// l'endpoint transversal `?action=acces` (celui que les autres
/// applications de l'équipe interrogent aussi).
class AccesBadge extends StatelessWidget {
  const AccesBadge({super.key, required this.acces, this.erreur});

  final AccesInfo? acces;
  final Object? erreur;

  @override
  Widget build(BuildContext context) {
    final info = acces;
    if (info == null) {
      return _Cadre(
        fond: AppColors.grisClair,
        couleur: AppColors.texteSecondaire,
        icone: Icons.help_outline,
        titre: context.tr('acces_titre'),
        valeur: context.tr('acces_inconnu'),
        detail: erreur == null ? null : messageErreur(context, erreur!),
      );
    }

    final ouvert = info.accesAutorise;
    return _Cadre(
      fond: ouvert ? AppColors.vertClair : AppColors.rougeClair,
      couleur: ouvert ? AppColors.vert : AppColors.rouge,
      icone: ouvert ? Icons.lock_open : Icons.lock,
      titre: context.tr('acces_titre'),
      valeur: context.tr(ouvert ? 'acces_ouvert' : 'acces_bloque'),
      detail: 'GET api.php?action=acces&id=${info.dossierId}',
    );
  }
}

class _Cadre extends StatelessWidget {
  const _Cadre({
    required this.fond,
    required this.couleur,
    required this.icone,
    required this.titre,
    required this.valeur,
    this.detail,
  });

  final Color fond;
  final Color couleur;
  final IconData icone;
  final String titre;
  final String valeur;
  final String? detail;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      label: '$titre : $valeur',
      excludeSemantics: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: fond,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: couleur, width: 1.5),
        ),
        child: Row(
          children: [
            Icon(icone, size: 32, color: couleur),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    titre,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.texteSecondaire,
                    ),
                  ),
                  Text(
                    valeur,
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 1,
                      color: couleur,
                    ),
                  ),
                  if (detail != null)
                    Text(
                      detail!,
                      style: const TextStyle(
                        fontSize: 12,
                        fontFamily: 'monospace',
                        color: AppColors.texteSecondaire,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
