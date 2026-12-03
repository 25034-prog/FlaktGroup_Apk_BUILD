/* ==========================================================================
   FläktGroup — Parcours d'arrivée · JavaScript d'amélioration progressive.
   Tout fonctionne sans JS (formulaires classiques + validation serveur) ;
   ce script ajoute : filtrage instantané, validation immédiate, aides de
   saisie, raisons des boutons indisponibles, raccourcis clavier.
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, racine) { return (racine || document).querySelector(sel); };
  var $$ = function (sel, racine) { return Array.prototype.slice.call((racine || document).querySelectorAll(sel)); };

  /** Annonce un message aux lecteurs d'écran (région aria-live). */
  function annoncer(texte) {
    var zone = $('#annonces');
    if (!zone) return;
    zone.textContent = '';
    window.setTimeout(function () { zone.textContent = texte; }, 50);
  }

  function normaliser(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // ------------------------------------------------------------------------
  // Messages flash : focus automatique, fermeture
  // ------------------------------------------------------------------------
  function initMessages() {
    var auto = $('[data-focus-auto]');
    if (auto) auto.focus({ preventScroll: false });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fermer]');
      if (!b) return;
      var alerte = b.closest('.alerte');
      if (alerte) { alerte.remove(); $('#contenu').focus(); }
    });
  }

  // ------------------------------------------------------------------------
  // Boutons indisponibles (aria-disabled) : expliquer pourquoi
  // ------------------------------------------------------------------------
  function initBoutonsBloques() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[aria-disabled="true"]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      var idRaison = b.getAttribute('aria-describedby');
      var raison = idRaison && document.getElementById(idRaison);
      annoncer('Action indisponible. ' + (b.dataset.raison || ''));
      if (raison) {
        raison.classList.remove('raison--flash');
        void raison.offsetWidth; // relance l'animation
        raison.classList.add('raison--flash');
      }
    }, true);
  }

  // ------------------------------------------------------------------------
  // Confirmation des actions sensibles
  // ------------------------------------------------------------------------
  function initConfirmations() {
    document.addEventListener('submit', function (e) {
      var b = e.submitter;
      if (e.defaultPrevented || !b || !b.dataset.confirmation) return;
      if (!window.confirm(b.dataset.confirmation)) e.preventDefault();
    });
  }

  // ------------------------------------------------------------------------
  // Validation des formulaires
  // ------------------------------------------------------------------------
  function zoneErreur(champ) {
    return document.getElementById(champ.id + '-erreur');
  }

  function libelle(champ) {
    var l = champ.id && $('label[for="' + champ.id + '"]');
    return l ? l.textContent.replace('*', '').replace('(obligatoire)', '').trim() : champ.name;
  }

  function estJourOuvre(valeur) {
    var p = valeur.split('-').map(Number);
    var j = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
    return j !== 0 && j !== 6;
  }

  /** Retourne le message d'erreur d'un champ ou '' s'il est valide. */
  function verifierChamp(champ) {
    var v = (champ.value || '').trim();
    if (champ.required && !v) return 'Ce champ est obligatoire.';
    if (!v) return '';
    if (champ.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Adresse e-mail invalide (exemple : prenom.nom@exemple.com).';
    if (champ.dataset.domaine && !v.toLowerCase().endsWith('@' + champ.dataset.domaine)) return 'L’adresse doit appartenir au domaine @' + champ.dataset.domaine + '.';
    if (champ.minLength > 0 && v.length < champ.minLength) return 'Au moins ' + champ.minLength + ' caractères (actuellement ' + v.length + ').';
    if (champ.maxLength > 0 && v.length > champ.maxLength) return 'Au plus ' + champ.maxLength + ' caractères.';
    if (champ.pattern && !new RegExp('^(?:' + champ.pattern + ')$').test(v)) return champ.dataset.messageMotif || 'Format invalide.';
    if (champ.dataset.motif) {
      try { if (!new RegExp(champ.dataset.motif, 'u').test(v)) return champ.dataset.messageMotif || 'Format invalide.'; } catch (err) { /* navigateur ancien : contrôle serveur */ }
    }
    if (champ.type === 'number') {
      var n = Number(v);
      if (!isFinite(n)) return 'Saisissez un nombre.';
      if (champ.min !== '' && n < Number(champ.min)) return 'La valeur minimale est ' + champ.min + '.';
      if (champ.max !== '' && n > Number(champ.max)) return 'La valeur maximale est ' + champ.max + '.';
    }
    if (champ.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Date invalide.';
      if (champ.min && v < champ.min) return 'La date ne peut pas être antérieure au ' + v_fr(champ.min) + '.';
      if (champ.dataset.jourOuvre !== undefined && !estJourOuvre(v)) return 'Choisissez un jour ouvré (du lundi au vendredi).';
    }
    return '';
  }

  function v_fr(iso) {
    var p = iso.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function afficherErreur(champ, message) {
    var zone = zoneErreur(champ);
    var conteneur = champ.closest('.champ');
    if (message) champ.setAttribute('aria-invalid', 'true'); else champ.removeAttribute('aria-invalid');
    if (conteneur) {
      conteneur.classList.toggle('champ--erreur', !!message);
      conteneur.classList.toggle('champ--valide', !message && !!champ.value && champ.dataset.touche === '1');
    }
    if (zone) {
      zone.hidden = !message;
      var t = zone.querySelector('[data-texte-erreur]');
      if (t) t.textContent = message;
      var ids = (champ.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
      if (message && ids.indexOf(zone.id) === -1) ids.push(zone.id);
      if (ids.length) champ.setAttribute('aria-describedby', ids.join(' '));
    }
  }

  function verifierGroupe(fs) {
    var coches = $$('input[type="checkbox"]', fs).filter(function (c) { return c.checked; });
    var message = coches.length ? '' : (fs.dataset.groupeRequis === 'kit' ? 'Sélectionnez au moins un équipement.' : 'Cochez au moins un élément.');
    var zone = document.getElementById(fs.id + '-erreur');
    fs.classList.toggle('champ--erreur', !!message);
    if (zone) { zone.hidden = !message; var t = zone.querySelector('[data-texte-erreur]'); if (t) t.textContent = message; }
    return message;
  }

  function mettreAJourResume(form, erreurs) {
    var resume = $('[data-resume-erreurs]', form);
    if (!resume) return;
    if (!erreurs.length) { resume.hidden = true; resume.innerHTML = ''; return; }
    resume.hidden = false;
    resume.innerHTML = '';
    var h = document.createElement('h2');
    h.innerHTML = '<span aria-hidden="true">⛔</span> ';
    h.appendChild(document.createTextNode(erreurs.length + ' erreur(s) à corriger'));
    var ul = document.createElement('ul');
    erreurs.forEach(function (er) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + er.id;
      a.textContent = er.libelle + ' : ' + er.message;
      a.addEventListener('click', function (e) { e.preventDefault(); var c = document.getElementById(er.id); if (c) { c.focus(); } });
      li.appendChild(a);
      ul.appendChild(li);
    });
    resume.appendChild(h);
    resume.appendChild(ul);
  }

  function initValidation() {
    $$('form[data-valider]').forEach(function (form) {
      var champs = function () { return $$('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea', form); };

      champs().forEach(function (c) {
        c.addEventListener('blur', function () {
          if (!c.value && c.dataset.touche !== '1') return;
          c.dataset.touche = '1';
          afficherErreur(c, verifierChamp(c));
        });
        c.addEventListener('input', function () {
          if (c.getAttribute('aria-invalid') === 'true' || c.dataset.touche === '1') afficherErreur(c, verifierChamp(c));
        });
      });
      $$('[data-groupe-requis]', form).forEach(function (fs) {
        fs.addEventListener('change', function () { verifierGroupe(fs); });
      });

      form.addEventListener('submit', function (e) {
        var erreurs = [];
        champs().forEach(function (c) {
          c.dataset.touche = '1';
          var m = verifierChamp(c);
          afficherErreur(c, m);
          if (m) erreurs.push({ id: c.id, libelle: libelle(c), message: m });
        });
        $$('[data-groupe-requis]', form).forEach(function (fs) {
          var m = verifierGroupe(fs);
          if (m) {
            var premier = $('input[type="checkbox"]', fs);
            erreurs.push({ id: premier ? premier.id : fs.id, libelle: ($('legend', fs) || fs).textContent.replace('*', '').trim(), message: m });
          }
        });
        // Bouton exigeant un champ rempli (ex. refus ⇒ commentaire obligatoire)
        var b = e.submitter;
        if (b && b.dataset.exige) {
          var cible = document.getElementById(b.dataset.exige);
          if (cible && cible.value.trim().length < 5) {
            var msg = 'Obligatoire pour « ' + b.textContent.trim() + ' » (5 caractères minimum).';
            afficherErreur(cible, msg);
            erreurs.push({ id: cible.id, libelle: libelle(cible), message: msg });
          }
        }
        if (erreurs.length) {
          e.preventDefault();
          e.stopImmediatePropagation();
          mettreAJourResume(form, erreurs);
          var resume = $('[data-resume-erreurs]', form);
          if (resume && !resume.hidden) resume.focus(); else document.getElementById(erreurs[0].id).focus();
          annoncer(erreurs.length + ' erreur(s) dans le formulaire. ' + erreurs[0].libelle + ' : ' + erreurs[0].message);
        }
      });
    });
  }

  /** Empêche la double soumission et donne un retour visuel immédiat. */
  function initSoumission() {
    document.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return;
      var form = e.target;
      if (form.method && form.method.toLowerCase() === 'get') return;
      if (form.dataset.envoi === '1') { e.preventDefault(); return; }
      form.dataset.envoi = '1';
      var b = e.submitter;
      if (b) {
        b.setAttribute('aria-busy', 'true');
        b.dataset.texteOrigine = b.innerHTML;
        var t = document.createElement('span');
        t.textContent = ' — envoi en cours…';
        b.appendChild(t);
      }
      annoncer('Envoi en cours…');
    });
    // Retour arrière (cache navigateur) : réactiver les formulaires
    window.addEventListener('pageshow', function () {
      $$('form[data-envoi="1"]').forEach(function (f) { delete f.dataset.envoi; });
      $$('[aria-busy="true"]').forEach(function (b) { b.removeAttribute('aria-busy'); if (b.dataset.texteOrigine) b.innerHTML = b.dataset.texteOrigine; });
    });
  }

  // ------------------------------------------------------------------------
  // Aides à la saisie
  // ------------------------------------------------------------------------
  function heureDans(fuseau) {
    try { return new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, hour: '2-digit', minute: '2-digit' }).format(new Date()); } catch (e) { return ''; }
  }

  function initPays() {
    var pays = $('select[data-pays]');
    if (!pays) return;
    var form = pays.form;
    var fuseau = form.elements.fuseau;
    var langue = form.elements.langue;
    var apercu = $('[data-apercu-local]', form);
    function apercuMaj() {
      if (!apercu) return;
      var opt = pays.selectedOptions[0];
      if (!fuseau.value) { apercu.textContent = ''; return; }
      var lib = langue.selectedOptions[0] && langue.value ? langue.selectedOptions[0].textContent : '—';
      apercu.textContent = '🕒 Heure locale actuelle (' + fuseau.value + ') : ' + heureDans(fuseau.value) + ' · Langue : ' + lib + (opt && opt.value ? ' · Pays : ' + opt.textContent.trim() : '');
    }
    pays.addEventListener('change', function () {
      var opt = pays.selectedOptions[0];
      if (opt && opt.dataset.fuseau) {
        fuseau.value = opt.dataset.fuseau;
        langue.value = opt.dataset.langue;
        afficherErreur(fuseau, '');
        afficherErreur(langue, '');
        annoncer('Fuseau et langue mis à jour selon le pays : ' + fuseau.value + ', ' + langue.selectedOptions[0].textContent + '.');
      }
      apercuMaj();
    });
    fuseau.addEventListener('change', apercuMaj);
    langue.addEventListener('change', apercuMaj);
    apercuMaj();
  }

  function initCompteurs() {
    $$('[data-compteur]').forEach(function (zone) {
      var p = document.createElement('p');
      p.className = 'compteur-car';
      p.id = zone.id + '-compteur';
      zone.insertAdjacentElement('afterend', p);
      function maj() { p.textContent = zone.value.length + ' / ' + zone.maxLength + ' caractères'; }
      zone.addEventListener('input', maj);
      maj();
    });
  }

  /** Lie un champ « dérivé » à sa source tant que l'utilisateur ne l'a pas modifié à la main. */
  function lierDerive(derive, calculer, sources, evenement) {
    if (!derive) return;
    var manuel = false;
    derive.addEventListener('input', function () { manuel = true; });
    sources.forEach(function (s) {
      s.addEventListener(evenement || 'input', function () { if (!manuel) { derive.value = calculer(); derive.dispatchEvent(new Event('change')); } });
    });
  }

  function initDerives() {
    var ident = $('[data-identifiant]');
    if (ident) {
      var email = ident.form.elements.email;
      lierDerive(email, function () { return ident.value.trim().toLowerCase() + '@' + ident.dataset.identifiant; }, [ident]);
    }
    var type = $('select[data-type-materiel]');
    if (type) {
      var cout = type.form.elements.cout_estime;
      lierDerive(cout, function () { var o = type.selectedOptions[0]; return o && o.dataset.cout ? o.dataset.cout : ''; }, [type], 'change');
    }
    var total = $('[data-montant-total]');
    if (total) {
      var cases = $$('input[data-montant]', total.form);
      lierDerive(total, function () {
        return cases.filter(function (c) { return c.checked; }).reduce(function (s, c) { return s + Number(c.dataset.montant); }, 0);
      }, cases, 'change');
    }
    var dest = $('select[data-modele-relance]');
    if (dest) {
      var msg = dest.form.elements.message;
      lierDerive(msg, function () { return dest.selectedOptions[0].dataset.modele || ''; }, [dest], 'change');
    }
  }

  // ------------------------------------------------------------------------
  // Tableau de bord : filtrage instantané
  // ------------------------------------------------------------------------
  function initFiltres() {
    var form = $('form[data-filtres]');
    if (!form) return;
    var lignes = $$('[data-ligne-dossier]');
    var nb = $('[data-nb]');
    var vide = $('[data-vide]');
    var q = form.elements.q;
    var statut = form.elements.statut;
    var pays = form.elements.pays;
    var alerte = form.elements.alerte;
    $$('[data-sans-js]', form).forEach(function (b) { b.hidden = true; });

    function appliquer(annonce) {
      var texte = normaliser(q.value);
      var n = 0;
      lignes.forEach(function (tr) {
        var ok = (!texte || tr.dataset.texte.indexOf(texte) !== -1)
          && (!statut.value || tr.dataset.statut === statut.value)
          && (!pays.value || tr.dataset.pays === pays.value)
          && (!alerte.checked || tr.dataset.alerte === '1');
        tr.hidden = !ok;
        if (ok) n += 1;
      });
      if (nb) nb.textContent = n;
      if (vide) vide.hidden = n > 0;
      $$('[data-filtre-rapide]').forEach(function (k) {
        var actif = k.dataset.filtreRapide === 'statut' ? statut.value === k.dataset.valeur && !alerte.checked : alerte.checked && !statut.value;
        if (actif) k.setAttribute('aria-current', 'true'); else k.removeAttribute('aria-current');
      });
      var params = new URLSearchParams();
      if (q.value.trim()) params.set('q', q.value.trim());
      if (statut.value) params.set('statut', statut.value);
      if (pays.value) params.set('pays', pays.value);
      if (alerte.checked) params.set('alerte', '1');
      history.replaceState(null, '', '/tache1' + (params.toString() ? '?' + params : ''));
      if (annonce) annoncer(n + ' dossier(s) affiché(s).');
    }

    var minuterie;
    q.addEventListener('input', function () { clearTimeout(minuterie); minuterie = setTimeout(function () { appliquer(false); }, 120); });
    [statut, pays, alerte].forEach(function (c) { c.addEventListener('change', function () { appliquer(false); }); });
    form.addEventListener('submit', function (e) { e.preventDefault(); appliquer(true); });

    $$('[data-filtre-rapide]').forEach(function (k) {
      k.addEventListener('click', function (e) {
        e.preventDefault();
        var dejaActif = k.getAttribute('aria-current') === 'true';
        q.value = ''; pays.value = '';
        if (k.dataset.filtreRapide === 'statut') { statut.value = dejaActif ? '' : k.dataset.valeur; alerte.checked = false; }
        else { alerte.checked = !dejaActif; statut.value = ''; }
        appliquer(true);
      });
    });
    $$('[data-reinitialiser]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        q.value = ''; statut.value = ''; pays.value = ''; alerte.checked = false;
        appliquer(true);
        q.focus();
      });
    });
  }

  function initSoumissionAuto() {
    $$('form[data-soumission-auto]').forEach(function (f) {
      $$('[data-sans-js]', f).forEach(function (b) { b.hidden = true; });
      $$('select', f).forEach(function (s) { s.addEventListener('change', function () { f.submit(); }); });
    });
  }

  // ------------------------------------------------------------------------
  // Raccourcis clavier
  // ------------------------------------------------------------------------
  function initClavier() {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var d = document.activeElement && document.activeElement.closest('details[open]');
        if (d) { d.open = false; d.querySelector('summary').focus(); return; }
        var a = $('.alerte [data-fermer]');
        if (a) a.click();
        return;
      }
      var cible = e.target;
      if (e.ctrlKey || e.metaKey || e.altKey || cible.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName)) return;
      if (e.key === '/') {
        var q = $('#q');
        e.preventDefault();
        if (q) { q.focus(); q.select(); } else window.location.href = '/tache1';
      } else if (e.key === 'n') {
        window.location.href = '/tache1/dossiers/nouveau';
      } else if (e.key === '?') {
        window.location.href = '/tache1/aide';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMessages();
    initBoutonsBloques();
    initValidation();      // avant initConfirmations / initSoumission (ordre des écouteurs)
    initConfirmations();
    initSoumission();
    initPays();
    initCompteurs();
    initDerives();
    initFiltres();
    initSoumissionAuto();
    initClavier();
  });
})();
