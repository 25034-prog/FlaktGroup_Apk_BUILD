import 'package:flutter/material.dart';

import '../l10n.dart';
import '../models/acces.dart';
import '../models/dossier.dart';
import '../models/historique.dart';
import '../models/role.dart';
import '../models/statut.dart';
import '../services/api_service.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/acces_badge.dart';
import '../widgets/etapes_stepper.dart';
import '../widgets/etat_vue.dart';
import '../widgets/formulaire_depart.dart';
import '../widgets/historique_timeline.dart';
import '../widgets/langue_bouton.dart';
import '../widgets/section_carte.dart';
import '../widgets/statut_badge.dart';

/// Fiche complète d'un dossier : accès, actions, récapitulatif,
/// frise des 10 étapes, notifications et historique.
class DossierDetailScreen extends StatefulWidget {
  const DossierDetailScreen({
    super.key,
    required this.api,
    required this.role,
    required this.dossier,
  });

  final ApiService api;
  final Role role;

  /// Version issue de la liste, affichée le temps du chargement.
  final Dossier dossier;

  @override
  State<DossierDetailScreen> createState() => _DossierDetailScreenState();
}

/// Lance un appel et capture son erreur, pour paralléliser sans
/// qu'un échec de l'un fasse échouer l'autre.
Future<(T?, Object?)> _tenter<T>(Future<T> appel) async {
  try {
    return (await appel, null);
  } catch (e) {
    return (null, e);
  }
}

class _DossierDetailScreenState extends State<DossierDetailScreen> {
  DossierDetail? _detail;
  Object? _erreur;
  AccesInfo? _acces;
  Object? _erreurAcces;
  bool _chargement = true;
  bool _actionEnCours = false;

  Dossier get _dossier => _detail?.dossier ?? widget.dossier;

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    final id = widget.dossier.id;
    // Détail et accès en parallèle.
    final appelDetail = _tenter(widget.api.getDossierDetail(id));
    final appelAcces = _tenter(widget.api.getAcces(id));
    final (detail, erreur) = await appelDetail;
    final (acces, erreurAcces) = await appelAcces;
    if (!mounted) return;
    setState(() {
      _detail = detail ?? _detail;
      _erreur = detail == null ? erreur : null;
      _acces = acces;
      _erreurAcces = erreurAcces;
      _chargement = false;
    });
  }

  Future<void> _executer(Transition t, {DateTime? dateDepart, int? duree}) async {
    if (t.type == TypeAction.critique) {
      final confirme = await _confirmer();
      if (confirme != true || !mounted) return;
    }
    setState(() => _actionEnCours = true);
    try {
      await widget.api.changerEtape(
        id: _dossier.id,
        nouveauStatut: t.cible,
        role: widget.role,
        dateDepart: dateDepart,
        dureeSuiviMail: duree,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: AppColors.vert,
        content: Text(context.tr('etape_ok', {'statut': t.cible.libelle(context.estFr)})),
      ));
      await _charger();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: AppColors.rouge,
        content: Text(messageErreur(context, e)),
      ));
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  Future<bool?> _confirmer() {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: const Icon(Icons.warning_amber_rounded, color: AppColors.rouge, size: 36),
        title: Text(ctx.tr('confirmer_titre')),
        content: Text(ctx.tr('confirmer_fermeture', {'nom': _dossier.nomEmploye})),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(ctx.tr('annuler')),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: AppColors.rouge,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(ctx.tr('confirmer')),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_dossier.nomEmploye, overflow: TextOverflow.ellipsis),
        actions: [
          const LangueBouton(),
          IconButton(
            tooltip: context.tr('actualiser'),
            icon: const Icon(Icons.refresh),
            onPressed: _actionEnCours ? null : _charger,
          ),
          const SizedBox(width: 4),
        ],
        bottom: _actionEnCours
            ? const PreferredSize(
                preferredSize: Size.fromHeight(3),
                child: LinearProgressIndicator(minHeight: 3),
              )
            : null,
      ),
      body: _corps(),
    );
  }

  Widget _corps() {
    if (_chargement && _detail == null) return const EtatChargement();
    if (_detail == null && _erreur != null) {
      return EtatErreur(
        erreur: _erreur!,
        onReessayer: () {
          setState(() => _chargement = true);
          _charger();
        },
      );
    }

    final gauche = <Widget>[_entete(), AccesBadge(acces: _acces, erreur: _erreurAcces), _actions(), _recap()];
    final droite = <Widget>[
      _etapes(),
      if ((_detail?.notifications ?? const []).isNotEmpty) _notifications(),
      _historique(),
    ];

    return RefreshIndicator(
      onRefresh: _charger,
      child: LayoutBuilder(
        builder: (context, contraintes) {
          final large = contraintes.maxWidth >= 1000;
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxWidth: large ? 1200 : 760),
                  child: large
                      ? Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(child: Column(children: _espacer(gauche))),
                            const SizedBox(width: 16),
                            Expanded(child: Column(children: _espacer(droite))),
                          ],
                        )
                      : Column(children: _espacer([...gauche, ...droite])),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  List<Widget> _espacer(List<Widget> blocs) => [
        for (var i = 0; i < blocs.length; i++) ...[
          if (i > 0) const SizedBox(height: 16),
          blocs[i],
        ],
      ];

  // --- En-tête --------------------------------------------------------

  Widget _entete() {
    final d = _dossier;
    return SectionCarte(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: AppColors.bleuClair,
                child: Text(
                  initiales(d.nomEmploye),
                  style: const TextStyle(
                    color: AppColors.bleu,
                    fontWeight: FontWeight.w800,
                    fontSize: 18,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        d.nomEmploye,
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: AppColors.texte,
                        ),
                      ),
                    ),
                    Text(
                      d.poste,
                      style: const TextStyle(fontSize: 15, color: AppColors.texteSecondaire),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          StatutBadge(statut: d.statut, codeBrut: d.statutCode),
          const SizedBox(height: 14),
          BarreProgression(statut: d.statut),
        ],
      ),
    );
  }

  // --- Actions contextuelles -------------------------------------------

  Widget _actions() {
    final fr = context.estFr;
    final statut = _dossier.statut;
    final actions = statut.actionsPour(widget.role);
    final roleAttendu = statut.roleAttendu;

    final Widget contenu;
    if (statut.estFerme) {
      contenu = _info(Icons.verified, AppColors.vert, AppColors.vertClair,
          context.tr('dossier_termine_desc'));
    } else if (actions.isEmpty) {
      final attente = roleAttendu == null
          ? ''
          : context.tr('attente_autre', {'role': roleAttendu.court(fr)});
      contenu = widget.role == Role.manager
          ? _info(Icons.visibility, AppColors.bleu, AppColors.bleuClair,
              '${context.tr('aucune_action_manager')}\n$attente')
          : _info(Icons.hourglass_top, AppColors.texteSecondaire, AppColors.grisClair, attente);
    } else {
      contenu = Column(
        children: _espacer([
          for (final t in actions)
            t.demandeDepart
                ? FormulaireDepart(
                    transition: t,
                    desactive: _actionEnCours,
                    onValider: (date, duree) => _executer(t, dateDepart: date, duree: duree),
                  )
                : _boutonAction(t),
        ]),
      );
    }

    return SectionCarte(
      titre: context.tr('actions_titre'),
      icone: Icons.touch_app,
      couleurBordure: actions.isNotEmpty ? AppColors.orange : null,
      child: contenu,
    );
  }

  Widget _boutonAction(Transition t) {
    final fr = context.estFr;
    final onPressed = _actionEnCours ? null : () => _executer(t);
    final icone = Icon(iconeStatut(t.cible));
    final libelle = Text(t.bouton(fr), textAlign: TextAlign.center);

    final bouton = switch (t.type) {
      TypeAction.normale => FilledButton.icon(onPressed: onPressed, icon: icone, label: libelle),
      TypeAction.alternative => OutlinedButton.icon(
          onPressed: onPressed,
          icon: icone,
          label: libelle,
          style: OutlinedButton.styleFrom(
            foregroundColor: AppColors.orangeTexte,
            backgroundColor: AppColors.orangeClair,
            side: const BorderSide(color: AppColors.orange, width: 1.5),
          ),
        ),
      TypeAction.critique => FilledButton.icon(
          onPressed: onPressed,
          icon: icone,
          label: libelle,
          style: FilledButton.styleFrom(
            backgroundColor: AppColors.rouge,
            foregroundColor: Colors.white,
          ),
        ),
    };

    var aide = t.aide(fr);
    if (t.cible == Statut.managerInforme) {
      final langue = context.tr(_dossier.managerFrancophone ? 'langue_fr' : 'langue_en');
      aide = '$aide ${context.tr('langue_recap', {'langue': langue})}';
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(width: double.infinity, child: bouton),
        const SizedBox(height: 6),
        Text(aide, style: const TextStyle(fontSize: 13, color: AppColors.texteSecondaire)),
      ],
    );
  }

  Widget _info(IconData icone, Color couleur, Color fond, String texte) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: fond, borderRadius: BorderRadius.circular(12)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icone, color: couleur),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              texte.trim(),
              style: TextStyle(color: couleur, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }

  // --- Récapitulatif ----------------------------------------------------

  Widget _recap() {
    final d = _dossier;
    final manager = d.managerNom == null
        ? '—'
        : [d.managerNom!, if (d.managerPays != null) d.managerPays!, d.managerFrancophone ? 'FR' : 'EN']
            .join(' · ');
    final suivi = d.dureeSuiviMail == null
        ? '—'
        : d.finSuiviMail != null
            ? context.tr('suivi_jours', {'n': d.dureeSuiviMail, 'date': formatDate(d.finSuiviMail)})
            : context.tr('suivi_jours_simple', {'n': d.dureeSuiviMail});

    return SectionCarte(
      titre: context.tr('recap_titre'),
      icone: Icons.assignment_ind,
      child: Column(
        children: [
          _ligne(Icons.supervisor_account, context.tr('manager_label'), manager),
          _ligne(Icons.login, context.tr('date_arrivee'), formatDate(d.dateArrivee)),
          _ligne(Icons.alternate_email, context.tr('email'),
              d.emailCompte ?? context.tr('email_absent'),
              selectionnable: d.emailCompte != null),
          _ligne(Icons.logout, context.tr('date_depart'), formatDate(d.dateDepart)),
          _ligne(Icons.mark_email_unread, context.tr('suivi_mail'), suivi),
          _ligne(Icons.lock_clock, context.tr('date_fermeture'), formatDate(d.dateFermeture)),
        ],
      ),
    );
  }

  Widget _ligne(IconData icone, String libelle, String valeur, {bool selectionnable = false}) {
    const style = TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.texte);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icone, size: 20, color: AppColors.texteSecondaire),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(libelle,
                    style: const TextStyle(fontSize: 12, color: AppColors.texteSecondaire)),
                selectionnable ? SelectableText(valeur, style: style) : Text(valeur, style: style),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // --- Étapes, notifications, historique ----------------------------------

  Widget _etapes() => SectionCarte(
        titre: context.tr('etapes_titre'),
        icone: Icons.timeline,
        child: EtapesStepper(
          actuel: _dossier.statut,
          visites: _detail?.statutsVisites ?? {_dossier.statut},
        ),
      );

  Widget _notifications() {
    final notifications = _detail?.notifications ?? const <NotificationDossier>[];
    return SectionCarte(
      titre: context.tr('notifications_titre'),
      icone: Icons.notifications,
      child: Column(
        children: _espacer([
          for (final n in notifications) _carteNotification(n),
        ]),
      ),
    );
  }

  Widget _carteNotification(NotificationDossier n) {
    final nonLue = n.lu == false;
    final infos = [
      if (n.destinataire != null) context.tr('pour', {'dest': n.destinataire}),
      if (n.date != null) formatDateHeure(n.date),
    ].join(' · ');

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: nonLue ? AppColors.orangeClair : AppColors.fond,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: nonLue ? AppColors.orange : AppColors.bordure),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  n.sujet ?? context.tr('notifications_titre'),
                  style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.texte),
                ),
              ),
              if (n.langue != null) _puce(n.langue!.toUpperCase(), AppColors.bleu, AppColors.bleuClair),
              if (nonLue) ...[
                const SizedBox(width: 6),
                _puce(context.tr('non_lu'), AppColors.orangeTexte, Colors.white),
              ],
            ],
          ),
          if (n.message.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(n.message, style: const TextStyle(color: AppColors.texte)),
          ],
          if (infos.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(infos, style: const TextStyle(fontSize: 12, color: AppColors.texteSecondaire)),
          ],
        ],
      ),
    );
  }

  Widget _puce(String texte, Color couleur, Color fond) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(
          color: fond,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: couleur),
        ),
        child: Text(
          texte,
          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: couleur),
        ),
      );

  Widget _historique() => SectionCarte(
        titre: context.tr('historique_titre'),
        icone: Icons.history,
        child: HistoriqueTimeline(evenements: _detail?.historique ?? const []),
      );
}
