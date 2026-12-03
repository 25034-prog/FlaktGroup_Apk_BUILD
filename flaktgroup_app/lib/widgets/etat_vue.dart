import 'package:flutter/material.dart';

import '../l10n.dart';
import '../services/api_service.dart';
import '../theme.dart';

/// Transforme une erreur en message lisible (traduit).
String messageErreur(BuildContext context, Object erreur) {
  if (erreur is ApiException) {
    final base = context.tr(erreur.cle);
    return erreur.detail == null ? base : '$base\n${erreur.detail}';
  }
  return erreur.toString();
}

/// Indicateur de chargement centré.
class EtatChargement extends StatelessWidget {
  const EtatChargement({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Semantics(
          liveRegion: true,
          label: context.tr('chargement'),
          child: const CircularProgressIndicator(),
        ),
      ),
    );
  }
}

/// Message d'erreur avec bouton « Réessayer ».
class EtatErreur extends StatelessWidget {
  const EtatErreur({super.key, required this.erreur, required this.onReessayer});

  final Object erreur;
  final VoidCallback onReessayer;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.cloud_off, size: 48, color: AppColors.rouge),
            const SizedBox(height: 12),
            Semantics(
              liveRegion: true,
              child: Text(
                messageErreur(context, erreur),
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 16, color: AppColors.texte),
              ),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: onReessayer,
              icon: const Icon(Icons.refresh),
              label: Text(context.tr('reessayer')),
            ),
          ],
        ),
      ),
    );
  }
}

/// Liste vide.
class EtatVide extends StatelessWidget {
  const EtatVide({super.key, required this.message, this.icone = Icons.inbox});

  final String message;
  final IconData icone;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40),
      child: Column(
        children: [
          Icon(icone, size: 48, color: AppColors.gris),
          const SizedBox(height: 8),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(color: AppColors.texteSecondaire, fontSize: 15),
          ),
        ],
      ),
    );
  }
}
