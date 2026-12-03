'use strict';
/**
 * Référentiels : pays, langues, fuseaux horaires, types de matériel, rôles.
 * Aucune dépendance HTTP ni base de données : réutilisable par la Tâche 2.
 */

const PAYS = [
  { code: 'FR', nom: 'France', drapeau: '🇫🇷', fuseau: 'Europe/Paris', langue: 'fr' },
  { code: 'DE', nom: 'Allemagne', drapeau: '🇩🇪', fuseau: 'Europe/Berlin', langue: 'de' },
  { code: 'SE', nom: 'Suède', drapeau: '🇸🇪', fuseau: 'Europe/Stockholm', langue: 'sv' },
  { code: 'FI', nom: 'Finlande', drapeau: '🇫🇮', fuseau: 'Europe/Helsinki', langue: 'fi' },
  { code: 'DK', nom: 'Danemark', drapeau: '🇩🇰', fuseau: 'Europe/Copenhagen', langue: 'da' },
  { code: 'NO', nom: 'Norvège', drapeau: '🇳🇴', fuseau: 'Europe/Oslo', langue: 'no' },
  { code: 'GB', nom: 'Royaume-Uni', drapeau: '🇬🇧', fuseau: 'Europe/London', langue: 'en' },
  { code: 'IT', nom: 'Italie', drapeau: '🇮🇹', fuseau: 'Europe/Rome', langue: 'it' },
  { code: 'ES', nom: 'Espagne', drapeau: '🇪🇸', fuseau: 'Europe/Madrid', langue: 'es' },
  { code: 'PL', nom: 'Pologne', drapeau: '🇵🇱', fuseau: 'Europe/Warsaw', langue: 'pl' },
  { code: 'BE', nom: 'Belgique', drapeau: '🇧🇪', fuseau: 'Europe/Brussels', langue: 'fr' },
  { code: 'IN', nom: 'Inde', drapeau: '🇮🇳', fuseau: 'Asia/Kolkata', langue: 'en' },
  { code: 'CN', nom: 'Chine', drapeau: '🇨🇳', fuseau: 'Asia/Shanghai', langue: 'zh' },
  { code: 'AE', nom: 'Émirats arabes unis', drapeau: '🇦🇪', fuseau: 'Asia/Dubai', langue: 'en' },
];

const LANGUES = {
  fr: 'Français', en: 'Anglais', de: 'Allemand', sv: 'Suédois', fi: 'Finnois',
  da: 'Danois', no: 'Norvégien', it: 'Italien', es: 'Espagnol', pl: 'Polonais', zh: 'Chinois',
};

/** Fuseaux proposés : ceux des pays + UTC (dédoublonnés). */
const FUSEAUX = [...new Set(PAYS.map((p) => p.fuseau).concat('UTC'))];

const ROLES = {
  RH: { libelle: 'Ressources humaines', icone: '👥' },
  IT: { libelle: 'Service informatique', icone: '💻' },
  MANAGER: { libelle: 'Manager / valideur', icone: '🧭' },
  ADMIN: { libelle: 'Administrateur', icone: '🛡️' },
};

const TYPES_MATERIEL = {
  PC_PORTABLE: { libelle: 'Ordinateur portable', cout: 1400 },
  ECRAN: { libelle: 'Écran 27"', cout: 280 },
  STATION_ACCUEIL: { libelle: "Station d'accueil", cout: 220 },
  CASQUE: { libelle: 'Casque audio', cout: 120 },
  TELEPHONE: { libelle: 'Téléphone mobile', cout: 650 },
  BADGE: { libelle: "Badge d'accès", cout: 15 },
  LICENCE: { libelle: 'Licence logicielle spécifique', cout: 900 },
  AUTRE: { libelle: 'Autre équipement', cout: 0 },
};

const KIT_PAR_DEFAUT = ['PC_PORTABLE', 'ECRAN', 'CASQUE', 'BADGE'];

function trouverPays(code) {
  return PAYS.find((p) => p.code === code) || null;
}

function libelleLangue(code) {
  return LANGUES[code] || code;
}

function fuseauValide(fuseau) {
  try {
    new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau });
    return true;
  } catch {
    return false;
  }
}

/** Décalage UTC lisible, ex. « UTC+1 », « UTC+5:30 ». */
function decalageUtc(fuseau, date = new Date()) {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, timeZoneName: 'shortOffset' })
      .formatToParts(date)
      .find((p) => p.type === 'timeZoneName');
    const v = part ? part.value.replace('GMT', 'UTC') : 'UTC';
    return v === 'UTC' ? 'UTC±0' : v;
  } catch {
    return '';
  }
}

/** Heure locale courante dans un fuseau, ex. « 14:05 ». */
function heureLocale(fuseau, date = new Date()) {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, hour: '2-digit', minute: '2-digit' }).format(date);
}

/** Formate un horodatage ISO pour affichage dans un fuseau donné. */
function formaterHorodatage(iso, fuseau = 'Europe/Paris') {
  if (!iso) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: fuseau, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));
}

/** Formate une date AAAA-MM-JJ en « mer. 03 déc. 2026 ». */
function formaterDate(jour) {
  if (!jour) return '';
  const [a, m, j] = jour.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  }).format(new Date(Date.UTC(a, m - 1, j)));
}

/** Description complète de la localisation d'un dossier ou d'un utilisateur. */
function localisation(paysCode, fuseau, langue, date = new Date()) {
  const p = trouverPays(paysCode);
  return {
    paysCode,
    paysNom: p ? p.nom : paysCode,
    drapeau: p ? p.drapeau : '🌐',
    fuseau,
    decalage: decalageUtc(fuseau, date),
    heureLocale: heureLocale(fuseau, date),
    langue,
    langueLibelle: libelleLangue(langue),
  };
}

/** « aujourd’hui », « dans 3 j. ouvrés », « il y a 2 j. ouvrés ». */
function libelleEcart(n) {
  if (n === 0) return 'aujourd’hui';
  const abs = Math.abs(n);
  const unite = abs > 1 ? 'j. ouvrés' : 'j. ouvré';
  return n > 0 ? `dans ${abs} ${unite}` : `il y a ${abs} ${unite}`;
}

module.exports = {
  libelleEcart,
  PAYS, LANGUES, FUSEAUX, ROLES, TYPES_MATERIEL, KIT_PAR_DEFAUT,
  trouverPays, libelleLangue, fuseauValide, decalageUtc, heureLocale,
  formaterHorodatage, formaterDate, localisation,
};
