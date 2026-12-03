import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/statut.dart';
import '../theme.dart';

/// Icône associée à chaque statut : l'information n'est jamais portée
/// par la couleur seule (accessibilité daltonisme).
IconData iconeStatut(Statut statut) => switch (statut) {
      Statut.demandeCreee => Icons.note_add,
      Statut.verificationIt => Icons.fact_check,
      Statut.enPauseInvestissement => Icons.pause_circle,
      Statut.materielOk => Icons.inventory_2,
      Statut.compteCree => Icons.person_add,
      Statut.managerInforme => Icons.mark_email_read,
      Statut.departDeclare => Icons.event_busy,
      Statut.enSuiviMail => Icons.forward_to_inbox,
      Statut.rappelEnvoye => Icons.notifications_active,
      Statut.ferme => Icons.lock,
      Statut.inconnu => Icons.help_outline,
    };

/// Pastille colorée : icône + libellé du statut.
class StatutBadge extends StatelessWidget {
  const StatutBadge({
    super.key,
    required this.statut,
    this.codeBrut,
    this.compact = false,
  });

  final Statut statut;

  /// Affiché si le statut reçu de l'API est inconnu.
  final String? codeBrut;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final style = styleStatut(statut);
    final libelle = statut == Statut.inconnu && (codeBrut?.isNotEmpty ?? false)
        ? codeBrut!
        : statut.libelle(context.estFr);

    return Semantics(
      label: '${context.tr('statut')} : $libelle',
      excludeSemantics: true,
      child: Container(
        padding: EdgeInsets.symmetric(
          horizontal: compact ? 8 : 10,
          vertical: compact ? 3 : 5,
        ),
        decoration: BoxDecoration(
          color: style.fond,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: style.accent.withValues(alpha: 0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(iconeStatut(statut), size: compact ? 14 : 16, color: style.texte),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                libelle,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: style.texte,
                  fontWeight: FontWeight.w600,
                  fontSize: compact ? 12 : 13,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// « Étape X/10 » + barre de progression.
class BarreProgression extends StatelessWidget {
  const BarreProgression({super.key, required this.statut});

  final Statut statut;

  @override
  Widget build(BuildContext context) {
    final style = styleStatut(statut);
    final texte = context.tr('etape_x', {'n': statut.numero});
    return Row(
      children: [
        Text(
          texte,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: AppColors.texteSecondaire,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: LinearProgressIndicator(
            value: statut.progression,
            minHeight: 8,
            borderRadius: BorderRadius.circular(8),
            color: style.accent,
            backgroundColor: AppColors.grisClair,
            semanticsLabel: texte,
          ),
        ),
      ],
    );
  }
}
