import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../l10n.dart';
import '../models/statut.dart';
import '../theme.dart';
import '../utils.dart';

/// Formulaire intégré à la fiche pour « Déclarer le départ » (RH) :
/// date de départ + durée de suivi de la boîte mail (30 jours par défaut).
class FormulaireDepart extends StatefulWidget {
  const FormulaireDepart({
    super.key,
    required this.transition,
    required this.desactive,
    required this.onValider,
  });

  final Transition transition;
  final bool desactive;
  final void Function(DateTime dateDepart, int dureeSuiviMail) onValider;

  @override
  State<FormulaireDepart> createState() => _FormulaireDepartState();
}

class _FormulaireDepartState extends State<FormulaireDepart> {
  final _formKey = GlobalKey<FormState>();
  final _dureeCtrl = TextEditingController(text: '30');
  final _dateCtrl = TextEditingController();
  late DateTime _date;

  @override
  void initState() {
    super.initState();
    _date = dateSeule(DateTime.now().add(const Duration(days: 30)));
    _dateCtrl.text = formatDate(_date);
  }

  @override
  void dispose() {
    _dureeCtrl.dispose();
    _dateCtrl.dispose();
    super.dispose();
  }

  Future<void> _choisirDate() async {
    final now = DateTime.now();
    final choix = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(now.year - 1),
      lastDate: DateTime(now.year + 5),
    );
    if (choix == null) return;
    setState(() {
      _date = choix;
      _dateCtrl.text = formatDate(choix);
    });
  }

  void _valider() {
    if (!_formKey.currentState!.validate()) return;
    widget.onValider(_date, int.parse(_dureeCtrl.text.trim()));
  }

  @override
  Widget build(BuildContext context) {
    final fr = context.estFr;
    final t = widget.transition;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.orangeClair,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.orange),
      ),
      child: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.event_busy, color: AppColors.orangeTexte),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    t.bouton(fr),
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: AppColors.orangeTexte,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(t.aide(fr), style: const TextStyle(color: AppColors.texte)),
            const SizedBox(height: 16),
            TextFormField(
              controller: _dateCtrl,
              readOnly: true,
              onTap: widget.desactive ? null : _choisirDate,
              decoration: decorationChamp(context.tr('date_depart'), icone: Icons.event),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _dureeCtrl,
              enabled: !widget.desactive,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              decoration: decorationChamp(
                context.tr('champ_duree'),
                icone: Icons.mark_email_unread,
                aide: context.tr('duree_defaut'),
              ),
              validator: (v) {
                final n = int.tryParse(v?.trim() ?? '');
                if (n == null || n < 1 || n > 365) return context.tr('duree_invalide');
                return null;
              },
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: widget.desactive ? null : _valider,
                icon: const Icon(Icons.check),
                label: Text(t.bouton(fr), textAlign: TextAlign.center),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
