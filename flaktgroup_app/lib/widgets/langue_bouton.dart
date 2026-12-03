import 'package:flutter/material.dart';

import '../l10n.dart';

/// Bascule FR / EN dans la barre du haut.
class LangueBouton extends StatelessWidget {
  const LangueBouton({super.key});

  @override
  Widget build(BuildContext context) {
    final fr = context.estFr;
    return Tooltip(
      message: context.tr('changer_langue'),
      child: TextButton.icon(
        onPressed: () => langueCourante.value = fr ? Langue.en : Langue.fr,
        icon: const Icon(Icons.translate, size: 18),
        label: Text(
          fr ? 'FR' : 'EN',
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
    );
  }
}
