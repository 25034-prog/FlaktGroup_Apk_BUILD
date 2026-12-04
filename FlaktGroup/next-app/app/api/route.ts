// API REST JSON de l'application (exécutée sur le serveur Vercel), branchée sur PostgreSQL.
//
//   POST /api?action=connexion        { email, motDePasse }        → { jeton, compte }
//   GET  /api?action=moi                                            → compte connecté
//   POST /api?action=changer-email    { motDePasse, nouvelEmail }  → { jeton, compte }
//   POST /api?action=changer-mdp      { actuel, nouveau }          → { compte }
//   GET  /api?action=dossiers[&id=12]                               → dossier(s)
//   POST /api?action=creer            { nom, prenom, email, date_arrivee } → { dossier, identifiants }
//   POST /api?action=etape            { id, statut_cible, commentaire?, date_depart?, materiel_restitue? }
//   GET  /api?action=acces&id=12   |   POST /api?action=acces { id, type, etat }
//   POST /api?action=supprimer        { id }
//   GET  /api?action=identifiants&id=12                             → { email, motDePasse | null }   (RH)
//   POST /api?action=reinitialiser-mdp { id }                       → { email, motDePasse }          (RH)
//   POST /api?action=demande-depart   { date, motif? } | { annuler: true }   (employé)
//
// Toutes les actions sauf « connexion » exigent l'en-tête  Authorization: Bearer <jeton>.
// Le rôle utilisé est TOUJOURS celui du compte en base (jamais celui envoyé par le navigateur).
import { NextResponse, type NextRequest } from 'next/server';
import { initialiser, sql } from '@/lib/serveur/db';
import {
  creerJeton,
  hasherMdp,
  lireJeton,
  motDePasseTemporaire,
  regleMotDePasse,
  verifierMdp,
} from '@/lib/serveur/securite';
import { CREATEUR, TRANSITIONS } from '@/lib/workflow';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

class ErreurApi extends Error {
  http: number;
  code: string;
  constructor(http: number, code: string, message: string) {
    super(message);
    this.http = http;
    this.code = code;
  }
}

const echec = (http: number, code: string, message: string): never => {
  throw new ErreurApi(http, code, message);
};

const ok = (data: unknown, http = 200) => NextResponse.json({ success: true, data, error: null }, { status: http });

const texte = (o: Ligne, cle: string) => String(o?.[cle] ?? '').trim();
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const ROLES_EQUIPE = ['RH', 'IT', 'MANAGER'];
const TYPES_ACCES = ['AD', 'MAIL', 'VPN', 'ERP'];
const ETATS_ACCES = ['ACTIF', 'DESACTIVE', 'SUPPRIME'];

// ------------------------------------------------------------------ comptes

function comptePublic(c: Ligne) {
  return {
    email: c.email,
    nom: c.nom,
    role: c.role,
    dossierId: c.dossier_id ?? undefined,
    mdpTemporaire: Boolean(c.mdp_temporaire),
  };
}

async function compteParEmail(email: string): Promise<Ligne | null> {
  const r = await sql()`SELECT * FROM comptes WHERE email = ${email.trim().toLowerCase()}`;
  return r[0] ?? null;
}

/** Un employé dont le dossier est fermé (« Compte fermé ») ne peut plus utiliser l'application. */
async function verifierCompteOuvert(compte: Ligne) {
  if (compte.role !== 'EMPLOYE' || !compte.dossier_id) return;
  const r = await sql()`SELECT statut FROM dossiers WHERE id = ${Number(compte.dossier_id)}`;
  if (r[0]?.statut === 'FERME') {
    echec(401, 'COMPTE_FERME', 'Votre compte a été fermé : vous n’avez plus accès à l’application.');
  }
}

async function compteConnecte(req: NextRequest): Promise<Ligne> {
  const entete = req.headers.get('authorization') ?? '';
  const email = lireJeton(entete.replace(/^Bearer\s+/i, ''));
  const compte = email ? await compteParEmail(email) : null;
  if (!compte) echec(401, 'SESSION', 'Session expirée : reconnectez-vous.');
  await verifierCompteOuvert(compte as Ligne); // coupe aussi les sessions déjà ouvertes
  return compte as Ligne;
}

function exigerRole(compte: Ligne, roles: string[], message: string) {
  if (!roles.includes(compte.role)) echec(403, 'ROLE_INTERDIT', message);
}

// ------------------------------------------------------------------ dossiers

/** Charge un dossier (id) ou tous les dossiers, avec historique et accès (3 requêtes au total). */
async function chargerDossiers(id: number | null = null): Promise<Ligne[]> {
  const q = sql();
  const ds = await q`
    SELECT id, nom, prenom, email, poste, service, manager_nom, statut,
           to_char(date_arrivee, 'YYYY-MM-DD') AS date_arrivee,
           to_char(date_depart, 'YYYY-MM-DD') AS date_depart,
           materiel, commentaire,
           to_char(depart_demande_date, 'YYYY-MM-DD') AS depart_demande_date,
           depart_demande_motif,
           to_char(depart_demande_le, 'YYYY-MM-DD HH24:MI:SS') AS depart_demande_le,
           to_char(created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at,
           to_char(updated_at, 'YYYY-MM-DD HH24:MI:SS') AS updated_at
    FROM dossiers
    WHERE ${id}::int IS NULL OR id = ${id}::int
    ORDER BY updated_at DESC, id DESC`;
  if (!ds.length) return [];
  const ids = ds.map((d) => Number(d.id));
  const hs = await q`
    SELECT dossier_id, statut, role, commentaire, to_char("date", 'YYYY-MM-DD HH24:MI:SS') AS "date"
    FROM historique WHERE dossier_id = ANY(${ids}::int[]) ORDER BY "date", id`;
  const as = await q`
    SELECT dossier_id, id, type, etat, identifiant, to_char("date", 'YYYY-MM-DD HH24:MI:SS') AS "date"
    FROM acces WHERE dossier_id = ANY(${ids}::int[]) ORDER BY id`;
  return ds.map((d) => ({
    ...d,
    historique: hs.filter((h) => h.dossier_id === d.id).map(({ dossier_id: _d, ...h }) => h),
    acces: as.filter((a) => a.dossier_id === d.id).map(({ dossier_id: _d, ...a }) => a),
  }));
}

async function dossier(id: number): Promise<Ligne> {
  const [d] = await chargerDossiers(id);
  if (!d) echec(404, 'INTROUVABLE', 'Dossier introuvable.');
  return d as Ligne;
}

function identifiantAcces(d: Ligne, type: string): string {
  const base = `${d.prenom}.${d.nom}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '-');
  if (type === 'MAIL') return d.email || `${base}@flaktgroup.example`;
  return type === 'AD' ? base : `${base}-${type.toLowerCase()}`;
}

// ------------------------------------------------------------------ actions

async function actionConnexion(c: Ligne) {
  const compte = await compteParEmail(texte(c, 'email'));
  if (!compte || !verifierMdp(String(c.motDePasse ?? ''), compte.hash)) {
    echec(401, 'IDENTIFIANTS', 'Adresse e-mail ou mot de passe incorrect.');
  }
  await verifierCompteOuvert(compte as Ligne);
  return { jeton: creerJeton((compte as Ligne).email), compte: comptePublic(compte as Ligne) };
}

async function actionChangerEmail(compte: Ligne, c: Ligne) {
  const nouvel = texte(c, 'nouvelEmail').toLowerCase();
  if (!EMAIL.test(nouvel)) echec(400, 'VALIDATION', "Format d'adresse e-mail invalide.");
  if (!verifierMdp(String(c.motDePasse ?? ''), compte.hash)) echec(400, 'VALIDATION', 'Mot de passe actuel incorrect.');
  if (nouvel === compte.email) echec(400, 'VALIDATION', "C'est déjà votre adresse e-mail.");
  if (await compteParEmail(nouvel)) echec(400, 'VALIDATION', 'Cette adresse e-mail est déjà utilisée.');
  await sql()`UPDATE comptes SET email = ${nouvel} WHERE email = ${compte.email}`;
  const maj = (await compteParEmail(nouvel)) as Ligne;
  return { jeton: creerJeton(nouvel), compte: comptePublic(maj) };
}

async function actionChangerMdp(compte: Ligne, c: Ligne) {
  const actuel = String(c.actuel ?? '');
  const nouveau = String(c.nouveau ?? '');
  if (!verifierMdp(actuel, compte.hash)) echec(400, 'VALIDATION', 'Mot de passe actuel incorrect.');
  const regle = regleMotDePasse(nouveau);
  if (regle) echec(400, 'VALIDATION', regle);
  if (nouveau === actuel) echec(400, 'VALIDATION', "Le nouveau mot de passe doit être différent de l'actuel.");
  // l'employé a choisi son mot de passe : on efface la copie du mot de passe temporaire
  await sql()`UPDATE comptes SET hash = ${hasherMdp(nouveau)}, mdp_temporaire = false, mdp_initial = NULL
              WHERE email = ${compte.email}`;
  return { compte: comptePublic({ ...compte, mdp_temporaire: false }) };
}

async function actionDossiers(compte: Ligne, req: NextRequest) {
  const idTexte = req.nextUrl.searchParams.get('id');
  if (compte.role === 'EMPLOYE') {
    // Un employé ne voit que son propre dossier.
    if (!idTexte || Number(idTexte) !== Number(compte.dossier_id)) {
      echec(403, 'ROLE_INTERDIT', 'Vous ne pouvez consulter que votre propre dossier.');
    }
  }
  if (idTexte) return dossier(Number(idTexte));
  return chargerDossiers();
}

async function actionCreer(compte: Ligne, c: Ligne) {
  exigerRole(compte, [CREATEUR], "Seuls les RH peuvent créer un membre.");
  const champs: [string, string][] = [
    ['prenom', 'Le prénom'],
    ['nom', 'Le nom'],
    ['email', "L'email"],
    ['date_arrivee', "La date d'arrivée"],
  ];
  for (const [cle, libelle] of champs) if (!texte(c, cle)) echec(400, 'VALIDATION', `${libelle} est obligatoire.`);
  const email = texte(c, 'email').toLowerCase();
  if (!EMAIL.test(email)) echec(400, 'VALIDATION', "Format d'email invalide.");
  if (!JOUR.test(texte(c, 'date_arrivee'))) echec(400, 'VALIDATION', "Date d'arrivée invalide.");
  if (await compteParEmail(email)) echec(400, 'VALIDATION', 'Un compte utilise déjà cette adresse e-mail.');

  const q = sql();
  const materiel = Array.isArray(c.materiel) ? c.materiel.map(String) : [];
  const commentaire = texte(c, 'commentaire') || null;
  const [ins] = await q`
    INSERT INTO dossiers (nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, materiel, commentaire)
    VALUES (${texte(c, 'nom')}, ${texte(c, 'prenom')}, ${email}, ${texte(c, 'poste')}, ${texte(c, 'service')},
            ${texte(c, 'manager_nom')}, 'DEMANDE_CREEE', ${texte(c, 'date_arrivee')}::date,
            ${JSON.stringify(materiel)}::jsonb, ${commentaire})
    RETURNING id`;
  const id = Number(ins.id);
  await q`INSERT INTO historique (dossier_id, statut, role, commentaire) VALUES (${id}, 'DEMANDE_CREEE', ${compte.role}, ${commentaire})`;

  const motDePasse = motDePasseTemporaire();
  await q`INSERT INTO comptes (email, hash, nom, role, dossier_id, mdp_temporaire, mdp_initial)
          VALUES (${email}, ${hasherMdp(motDePasse)}, ${`${texte(c, 'prenom')} ${texte(c, 'nom')}`}, 'EMPLOYE', ${id}, true,
                  ${motDePasse})`;

  return { dossier: await dossier(id), identifiants: { email, motDePasse } };
}

async function actionEtape(compte: Ligne, c: Ligne) {
  exigerRole(compte, ROLES_EQUIPE, 'Action réservée à l’équipe RH, IT ou Manager.');
  const id = Number(c.id ?? 0);
  const cible = (texte(c, 'statut_cible') || texte(c, 'statut')).toUpperCase();
  const d = await dossier(id);
  const actuel = String(d.statut);
  const t = TRANSITIONS.find((x) => x.de === actuel && x.vers === cible);
  if (!t) echec(409, 'TRANSITION_INVALIDE', `Passage de ${actuel} à ${cible} impossible.`);
  if (!t!.roles.includes(compte.role)) echec(403, 'ROLE_INTERDIT', `Le rôle ${compte.role} ne peut pas faire cette étape.`);

  const commentaire = texte(c, 'commentaire') || null;
  const dateDepart = texte(c, 'date_depart') || null;
  if (cible === 'EN_PAUSE_INVESTISSEMENT' && !commentaire) echec(400, 'VALIDATION', 'Le motif de la mise en pause est obligatoire.');
  if (cible === 'DEPART_DECLARE' && (!dateDepart || !JOUR.test(dateDepart))) echec(400, 'VALIDATION', 'La date de départ est obligatoire.');
  if (cible === 'FERME' && c.materiel_restitue !== true) echec(400, 'VALIDATION', 'Le matériel doit être restitué avant la fermeture.');

  const q = sql();
  const maj = await q`
    UPDATE dossiers
    SET statut = ${cible}, date_depart = COALESCE(${dateDepart}::date, date_depart), updated_at = now(),
        depart_demande_date = CASE WHEN ${cible}::text = 'DEPART_DECLARE' THEN NULL ELSE depart_demande_date END,
        depart_demande_motif = CASE WHEN ${cible}::text = 'DEPART_DECLARE' THEN NULL ELSE depart_demande_motif END,
        depart_demande_le = CASE WHEN ${cible}::text = 'DEPART_DECLARE' THEN NULL ELSE depart_demande_le END
    WHERE id = ${id} AND statut = ${actuel}
    RETURNING id`;
  if (!maj.length) echec(409, 'TRANSITION_INVALIDE', 'Le dossier a été modifié entre-temps. Rechargez-le.');
  await q`INSERT INTO historique (dossier_id, statut, role, commentaire) VALUES (${id}, ${cible}, ${compte.role}, ${commentaire})`;
  return dossier(id);
}

async function actionAcces(compte: Ligne, req: NextRequest, methode: string, c: Ligne) {
  const q = sql();
  if (methode === 'GET') {
    const id = Number(req.nextUrl.searchParams.get('id') ?? 0);
    if (compte.role === 'EMPLOYE' && id !== Number(compte.dossier_id)) {
      echec(403, 'ROLE_INTERDIT', 'Vous ne pouvez consulter que vos propres accès.');
    }
    return (await dossier(id)).acces;
  }
  exigerRole(compte, ['IT'], "Seule l'IT peut gérer les accès.");
  const id = Number(c.id ?? 0);
  const type = texte(c, 'type').toUpperCase();
  const etat = texte(c, 'etat').toUpperCase();
  if (!TYPES_ACCES.includes(type) || !ETATS_ACCES.includes(etat)) echec(400, 'VALIDATION', "Type ou état d'accès invalide.");
  const d = await dossier(id);
  await q`
    INSERT INTO acces (dossier_id, type, etat, identifiant)
    VALUES (${id}, ${type}, ${etat}, ${identifiantAcces(d, type)})
    ON CONFLICT (dossier_id, type) DO UPDATE SET etat = EXCLUDED.etat, "date" = now()`;
  await q`UPDATE dossiers SET updated_at = now() WHERE id = ${id}`;
  return (await dossier(id)).acces;
}

/** RH : identifiants de l'employé d'un dossier (le mot de passe n'est visible que s'il est encore temporaire). */
async function actionIdentifiants(compte: Ligne, req: NextRequest) {
  exigerRole(compte, [CREATEUR], 'Seuls les RH peuvent consulter les identifiants.');
  const id = Number(req.nextUrl.searchParams.get('id') ?? 0);
  const [c] = await sql()`SELECT email, mdp_temporaire, mdp_initial FROM comptes WHERE role = 'EMPLOYE' AND dossier_id = ${id}`;
  if (!c) echec(404, 'INTROUVABLE', "Aucun compte employé n'est lié à ce dossier.");
  return {
    email: c.email,
    motDePasse: c.mdp_temporaire ? (c.mdp_initial ?? null) : null,
    temporaire: Boolean(c.mdp_temporaire),
  };
}

/** RH : nouveau mot de passe temporaire pour un employé (mot de passe perdu). */
async function actionReinitialiserMdp(compte: Ligne, c: Ligne) {
  exigerRole(compte, [CREATEUR], 'Seuls les RH peuvent réinitialiser un mot de passe.');
  const id = Number(c.id ?? 0);
  const motDePasse = motDePasseTemporaire();
  const r = await sql()`UPDATE comptes SET hash = ${hasherMdp(motDePasse)}, mdp_temporaire = true, mdp_initial = ${motDePasse}
                        WHERE role = 'EMPLOYE' AND dossier_id = ${id} RETURNING email`;
  if (!r.length) echec(404, 'INTROUVABLE', "Aucun compte employé n'est lié à ce dossier.");
  return { email: r[0].email, motDePasse, temporaire: true };
}

/** L'employé demande (ou annule) son départ ; les RH / le Manager le déclarent ensuite. */
async function actionDemandeDepart(compte: Ligne, c: Ligne) {
  exigerRole(compte, ['EMPLOYE'], 'Seul l’employé peut demander son départ.');
  const id = Number(compte.dossier_id ?? 0);
  const d = await dossier(id);
  const q = sql();
  if (c.annuler === true) {
    await q`UPDATE dossiers SET depart_demande_date = NULL, depart_demande_motif = NULL, depart_demande_le = NULL,
            updated_at = now() WHERE id = ${id}`;
    return dossier(id);
  }
  if (d.statut !== 'MANAGER_INFORME') {
    echec(409, 'TRANSITION_INVALIDE', 'Une demande de départ est possible seulement quand votre arrivée est terminée.');
  }
  const date = texte(c, 'date');
  if (!JOUR.test(date)) echec(400, 'VALIDATION', 'La date de départ souhaitée est obligatoire.');
  if (date < new Date().toISOString().slice(0, 10)) echec(400, 'VALIDATION', 'La date ne peut pas être passée.');
  const motif = texte(c, 'motif') || null;
  await q`UPDATE dossiers SET depart_demande_date = ${date}::date, depart_demande_motif = ${motif},
          depart_demande_le = now(), updated_at = now() WHERE id = ${id}`;
  return dossier(id);
}

async function actionSupprimer(compte: Ligne, c: Ligne) {
  exigerRole(compte, [CREATEUR], 'Seuls les RH peuvent supprimer un membre.');
  const id = Number(c.id ?? 0);
  await dossier(id);
  // historique, accès et compte employé sont supprimés en cascade
  await sql()`DELETE FROM dossiers WHERE id = ${id}`;
  return { id };
}

// ------------------------------------------------------------------ routeur

async function traiter(req: NextRequest, methode: 'GET' | 'POST') {
  try {
    await initialiser();
    const action = req.nextUrl.searchParams.get('action') ?? '';
    const corps: Ligne = methode === 'POST' ? await req.json().catch(() => ({})) : {};

    if (action === 'connexion') {
      if (methode !== 'POST') echec(405, 'VALIDATION', 'Utiliser POST.');
      return ok(await actionConnexion(corps));
    }

    const compte = await compteConnecte(req);
    switch (action) {
      case 'moi':
        return ok(comptePublic(compte));
      case 'changer-email':
        return ok(await actionChangerEmail(compte, corps));
      case 'changer-mdp':
        return ok(await actionChangerMdp(compte, corps));
      case 'dossiers':
        return ok(await actionDossiers(compte, req));
      case 'creer':
        return ok(await actionCreer(compte, corps), 201);
      case 'etape':
        return ok(await actionEtape(compte, corps));
      case 'acces':
        return ok(await actionAcces(compte, req, methode, corps));
      case 'supprimer':
        return ok(await actionSupprimer(compte, corps));
      case 'identifiants':
        return ok(await actionIdentifiants(compte, req));
      case 'reinitialiser-mdp':
        return ok(await actionReinitialiserMdp(compte, corps));
      case 'demande-depart':
        return ok(await actionDemandeDepart(compte, corps));
      default:
        return echec(400, 'VALIDATION', 'Action inconnue.');
    }
  } catch (e) {
    if (e instanceof ErreurApi) {
      return NextResponse.json(
        { success: false, data: null, error: { code: e.code, message: e.message } },
        { status: e.http },
      );
    }
    console.error('[API]', e);
    const message = e instanceof Error ? e.message : 'Erreur serveur.';
    return NextResponse.json({ success: false, data: null, error: { code: 'SERVEUR', message } }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return traiter(req, 'GET');
}

export async function POST(req: NextRequest) {
  return traiter(req, 'POST');
}
