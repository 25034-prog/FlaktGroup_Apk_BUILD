import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/statut.dart';
import '../theme.dart';

/// Frise verticale des 10 étapes : fait / en cours / en pause / à venir /
/// non nécessaire (la pause, si le matériel était disponible).
class EtapesStepper extends StatelessWidget {
  const EtapesStepper({super.key, required this.actuel, required this.visites});

  final Statut actuel;
  final Set<Statut> visites;

  @override
  Widget build(BuildContext context) {
    final etapes = Statut.etapes;
    return Column(
      children: [
        for (var i = 0; i < etapes.length; i++)
          _LigneEtape(
            etape: etapes[i],
            etat: etatEtape(etapes[i], actuel, visites),
            derniere: i == etapes.length - 1,
          ),
      ],
    );
  }
}

class _LigneEtape extends StatelessWidget {
  const _LigneEtape({required this.etape, required this.etat, required this.derniere});

  final Statut etape;
  final EtatEtape etat;
  final bool derniere;

  @override
  Widget build(BuildContext context) {
    final fr = context.estFr;
    final (libelleEtat, couleurEtat) = switch (etat) {
      EtatEtape.fait => (context.tr('etape_fait'), AppColors.vert),
      EtatEtape.enCours => (context.tr('etape_en_cours'), AppColors.bleu),
      EtatEtape.bloque => (context.tr('etape_bloquee'), AppColors.orangeTexte),
      EtatEtape.aVenir => (context.tr('etape_a_venir'), AppColors.texteSecondaire),
      EtatEtape.ignore => (context.tr('etape_ignoree'), AppColors.texteSecondaire),
    };
    final actif = etat == EtatEtape.enCours || etat == EtatEtape.bloque;
    final roleAttendu = etape.roleAttendu;

    return Semantics(
      label: '${etape.numero}. ${etape.libelle(fr)} : $libelleEtat',
      excludeSemantics: true,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              width: 36,
              child: Column(
                children: [
                  _Pastille(numero: etape.numero, etat: etat),
                  if (!derniere)
                    Expanded(
                      child: Center(
                        child: Container(
                          width: 2,
                          color: etat == EtatEtape.fait ? AppColors.vert : AppColors.bordure,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(top: 6, bottom: derniere ? 0 : 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      etape.libelle(fr),
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: actif ? FontWeight.w800 : FontWeight.w600,
                        color: etat == EtatEtape.ignore
                            ? AppColors.texteSecondaire
                            : AppColors.texte,
                        decoration:
                            etat == EtatEtape.ignore ? TextDecoration.lineThrough : null,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      actif && roleAttendu != null
                          ? '$libelleEtat · ${context.tr('en_attente_de', {'role': roleAttendu.court(fr)})}'
                          : libelleEtat,
                      style: TextStyle(fontSize: 13, color: couleurEtat, fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Pastille extends StatelessWidget {
  const _Pastille({required this.numero, required this.etat});

  final int numero;
  final EtatEtape etat;

  @override
  Widget build(BuildContext context) {
    final (Color fond, Color bordure, Widget contenu) = switch (etat) {
      EtatEtape.fait => (
          AppColors.vert,
          AppColors.vert,
          const Icon(Icons.check, size: 18, color: Colors.white),
        ),
      EtatEtape.enCours => (
          AppColors.bleu,
          AppColors.bleu,
          Text('$numero',
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
        ),
      EtatEtape.bloque => (
          AppColors.orange,
          AppColors.orange,
          const Icon(Icons.pause, size: 18, color: AppColors.texte),
        ),
      EtatEtape.aVenir => (
          Colors.white,
          AppColors.gris,
          Text('$numero',
              style: const TextStyle(
                  color: AppColors.texteSecondaire, fontWeight: FontWeight.w700)),
        ),
      EtatEtape.ignore => (
          AppColors.grisClair,
          AppColors.bordure,
          const Icon(Icons.remove, size: 18, color: AppColors.texteSecondaire),
        ),
    };

    return Container(
      width: 32,
      height: 32,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: fond,
        shape: BoxShape.circle,
        border: Border.all(color: bordure, width: 2),
      ),
      child: contenu,
    );
  }
}
