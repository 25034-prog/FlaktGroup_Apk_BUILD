import 'package:flutter/material.dart';

import '../config.dart';
import '../l10n.dart';
import '../models/dossier.dart';
import '../models/manager.dart';
import '../models/role.dart';
import '../services/api_service.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/etat_vue.dart';
import '../widgets/langue_bouton.dart';
import '../widgets/section_carte.dart';

/// Formulaire RH : déclarer une nouvelle arrivée.
/// Renvoie `true` à l'écran précédent si le dossier a été créé.
class NouvelleArriveeScreen extends StatefulWidget {
  const NouvelleArriveeScreen({super.key, required this.api, this.dossiers = const []});

  final ApiService api;

  /// Dossiers déjà chargés : on y récupère les managers connus.
  final List<Dossier> dossiers;

  @override
  State<NouvelleArriveeScreen> createState() => _NouvelleArriveeScreenState();
}

class _NouvelleArriveeScreenState extends State<NouvelleArriveeScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nom = TextEditingController();
  final _poste = TextEditingController();
  final _dateCtrl = TextEditingController();

  late DateTime _date;
  List<Manager> _managers = const [];
  int? _managerId;
  bool _managerManquant = false;
  bool _chargementManagers = true;
  bool _envoi = false;

  @override
  void initState() {
    super.initState();
    _date = dateSeule(DateTime.now().add(const Duration(days: 7)));
    _dateCtrl.text = formatDate(_date);
    _managers = _fusionner(const []);
    _choisirManagerParDefaut();
    _chargerManagers();
  }

  @override
  void dispose() {
    _nom.dispose();
    _poste.dispose();
    _dateCtrl.dispose();
    super.dispose();
  }

  /// Managers = config.dart + ceux vus dans les dossiers + ceux de l'API.
  List<Manager> _fusionner(List<Manager> depuisApi) {
    final parId = <int, Manager>{};
    for (final m in AppConfig.managersParDefaut) {
      parId[m.id] = m;
    }
    for (final d in widget.dossiers) {
      final m = d.manager;
      if (m != null) parId[m.id] = m;
    }
    for (final m in depuisApi) {
      parId[m.id] = m;
    }
    return parId.values.toList()..sort((a, b) => a.nom.compareTo(b.nom));
  }

  void _choisirManagerParDefaut() {
    if (_managerId != null) return;
    final lars = _managers.where((m) => m.id == Role.manager.managerId);
    if (lars.isNotEmpty) _managerId = lars.first.id;
  }

  Future<void> _chargerManagers() async {
    final depuisApi = await widget.api.getManagers();
    if (!mounted) return;
    setState(() {
      _managers = _fusionner(depuisApi);
      _chargementManagers = false;
      _choisirManagerParDefaut();
    });
  }

  Manager? get _managerChoisi {
    for (final m in _managers) {
      if (m.id == _managerId) return m;
    }
    return null;
  }

  Future<void> _choisirDate() async {
    final now = DateTime.now();
    final choix = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(now.year - 1),
      lastDate: DateTime(now.year + 3),
    );
    if (choix == null) return;
    setState(() {
      _date = choix;
      _dateCtrl.text = formatDate(choix);
    });
  }

  Future<void> _valider() async {
    final formulaireOk = _formKey.currentState!.validate();
    setState(() => _managerManquant = _managerId == null);
    if (!formulaireOk || _managerId == null) return;

    setState(() => _envoi = true);
    try {
      await widget.api.creerDossier(
        nomEmploye: _nom.text.trim(),
        poste: _poste.text.trim(),
        managerId: _managerId!,
        dateArrivee: _date,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: AppColors.vert,
        content: Text(context.tr('dossier_cree')),
      ));
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _envoi = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: AppColors.rouge,
        content: Text(messageErreur(context, e)),
      ));
    }
  }

  String? _obligatoire(String? v) =>
      (v == null || v.trim().isEmpty) ? context.tr('champ_obligatoire') : null;

  @override
  Widget build(BuildContext context) {
    final manager = _managerChoisi;
    return Scaffold(
      appBar: AppBar(
        title: Text(context.tr('nouvelle_arrivee')),
        actions: const [LangueBouton(), SizedBox(width: 4)],
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          autovalidateMode: AutovalidateMode.onUserInteraction,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 640),
                  child: SectionCarte(
                    titre: context.tr('nouvelle_arrivee'),
                    icone: Icons.person_add_alt_1,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          context.tr('form_intro'),
                          style: const TextStyle(color: AppColors.texteSecondaire),
                        ),
                        const SizedBox(height: 20),
                        TextFormField(
                          controller: _nom,
                          textCapitalization: TextCapitalization.words,
                          textInputAction: TextInputAction.next,
                          decoration: decorationChamp(context.tr('champ_nom'), icone: Icons.person),
                          validator: _obligatoire,
                        ),
                        const SizedBox(height: 16),
                        TextFormField(
                          controller: _poste,
                          textCapitalization: TextCapitalization.sentences,
                          textInputAction: TextInputAction.next,
                          decoration: decorationChamp(context.tr('champ_poste'), icone: Icons.work),
                          validator: _obligatoire,
                        ),
                        const SizedBox(height: 16),
                        DropdownMenu<int>(
                          // Recrée le menu quand la liste se complète.
                          key: ValueKey(_managers.length),
                          initialSelection: _managerId,
                          expandedInsets: EdgeInsets.zero,
                          requestFocusOnTap: false,
                          label: Text(context.tr('champ_manager')),
                          leadingIcon: const Icon(Icons.supervisor_account),
                          onSelected: (id) => setState(() {
                            _managerId = id;
                            _managerManquant = false;
                          }),
                          dropdownMenuEntries: [
                            for (final m in _managers)
                              DropdownMenuEntry<int>(
                                value: m.id,
                                label: '${m.nom} — ${m.pays ?? '?'} · ${m.codeLangue}',
                              ),
                          ],
                        ),
                        if (_managerManquant)
                          Padding(
                            padding: const EdgeInsets.only(top: 6, left: 12),
                            child: Text(
                              context.tr('choisir_manager'),
                              style: const TextStyle(color: AppColors.rouge, fontSize: 12),
                            ),
                          ),
                        if (!_chargementManagers && _managers.isEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Text(
                              context.tr('aucun_manager'),
                              style: const TextStyle(color: AppColors.orangeTexte),
                            ),
                          ),
                        if (manager != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 8, left: 4),
                            child: Row(
                              children: [
                                const Icon(Icons.translate, size: 16, color: AppColors.texteSecondaire),
                                const SizedBox(width: 6),
                                Expanded(
                                  child: Text(
                                    context.tr('langue_recap', {
                                      'langue': context.tr(manager.francophone ? 'langue_fr' : 'langue_en'),
                                    }),
                                    style: const TextStyle(
                                      color: AppColors.texteSecondaire,
                                      fontSize: 13,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        const SizedBox(height: 16),
                        TextFormField(
                          controller: _dateCtrl,
                          readOnly: true,
                          onTap: _choisirDate,
                          decoration: decorationChamp(
                            context.tr('champ_date_arrivee'),
                            icone: Icons.event,
                          ),
                        ),
                        const SizedBox(height: 24),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton.icon(
                            onPressed: _envoi ? null : _valider,
                            icon: _envoi
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(strokeWidth: 2),
                                  )
                                : const Icon(Icons.send),
                            label: Text(context.tr('creer_dossier')),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
