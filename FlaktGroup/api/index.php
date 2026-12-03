<?php
/**
 * FläktGroup · Jour 1 → Dernier jour : API REST JSON (PHP 8 + MySQL).
 * Contrat complet : ../API_CONTRACT.md
 *
 *   GET  index.php?action=dossiers[&id=12][&statut=...][&q=...]
 *   POST index.php?action=creer
 *   POST index.php?action=etape
 *   GET  index.php?action=acces&id=12
 *   POST index.php?action=acces
 *   POST index.php?action=supprimer   (RH : supprime le dossier, son historique et ses accès)
 *
 * Réponse : { "success": bool, "data": ..., "error": null | { "code", "message" } }
 */
declare(strict_types=1);

// ---------- CORS (l'appli Next.js tourne sur un autre port ou un autre domaine) ----------
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Role');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Content-Type: application/json; charset=utf-8');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$CONFIG = require __DIR__ . '/config.php';

// ---------- Règles métier (identiques à lib/workflow.ts côté Next.js) ----------
const ROLES = ['RH', 'IT', 'MANAGER'];
const ROLE_CREATEUR = 'RH';
const TRANSITIONS = [
    'DEMANDE_CREEE'           => ['VERIFICATION_IT' => ['IT']],
    'VERIFICATION_IT'         => ['MATERIEL_OK' => ['IT'], 'EN_PAUSE_INVESTISSEMENT' => ['IT']],
    'EN_PAUSE_INVESTISSEMENT' => ['MATERIEL_OK' => ['IT', 'MANAGER']],
    'MATERIEL_OK'             => ['COMPTE_CREE' => ['IT']],
    'COMPTE_CREE'             => ['MANAGER_INFORME' => ['IT', 'MANAGER']],
    'MANAGER_INFORME'         => ['DEPART_DECLARE' => ['RH', 'MANAGER']],
    'DEPART_DECLARE'          => ['EN_SUIVI_MAIL' => ['IT']],
    'EN_SUIVI_MAIL'           => ['RAPPEL_ENVOYE' => ['IT']],
    'RAPPEL_ENVOYE'           => ['FERME' => ['IT']],
];
const TYPES_ACCES = ['AD', 'MAIL', 'VPN', 'ERP'];
const ETATS_ACCES = ['ACTIF', 'DESACTIVE', 'SUPPRIME'];

// ---------- Réponses ----------
function repondre($data, int $http = 200): void
{
    http_response_code($http);
    echo json_encode(['success' => true, 'data' => $data, 'error' => null], JSON_UNESCAPED_UNICODE);
    exit;
}

function erreur(int $http, string $code, string $message): void
{
    http_response_code($http);
    echo json_encode(
        ['success' => false, 'data' => null, 'error' => ['code' => $code, 'message' => $message]],
        JSON_UNESCAPED_UNICODE
    );
    exit;
}

// ---------- Entrées ----------
function corps(): array
{
    $brut = file_get_contents('php://input');
    $json = $brut ? json_decode($brut, true) : null;
    return is_array($json) ? $json : $_POST;
}

function texte(array $src, string $cle): string
{
    return trim((string)($src[$cle] ?? ''));
}

function roleDe(array $corps): string
{
    $role = strtoupper(texte($corps, 'role') ?: (string)($_SERVER['HTTP_X_ROLE'] ?? ''));
    if (!in_array($role, ROLES, true)) {
        erreur(400, 'VALIDATION', 'Rôle manquant ou inconnu (RH, IT ou MANAGER).');
    }
    return $role;
}

function dateValide(string $d): bool
{
    $dt = DateTime::createFromFormat('Y-m-d', $d);
    return $dt !== false && $dt->format('Y-m-d') === $d;
}

// ---------- Base de données ----------
function db(): PDO
{
    static $pdo = null;
    global $CONFIG;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $CONFIG['db_host'], $CONFIG['db_name']);
        $pdo = new PDO($dsn, $CONFIG['db_user'], $CONFIG['db_pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

function chargerAcces(int $id): array
{
    $st = db()->prepare('SELECT id, type, etat, identifiant, `date` FROM acces WHERE dossier_id = ? ORDER BY id');
    $st->execute([$id]);
    return array_map(static function (array $a): array {
        $a['id'] = (int)$a['id'];
        return $a;
    }, $st->fetchAll());
}

function chargerDossier(int $id): ?array
{
    $st = db()->prepare('SELECT * FROM dossiers WHERE id = ?');
    $st->execute([$id]);
    $d = $st->fetch();
    if (!$d) {
        return null;
    }
    $d['id'] = (int)$d['id'];
    $materiel = json_decode((string)($d['materiel'] ?? ''), true);
    $d['materiel'] = is_array($materiel) ? $materiel : [];

    $h = db()->prepare('SELECT statut, role, commentaire, `date` FROM historique WHERE dossier_id = ? ORDER BY `date`, id');
    $h->execute([$id]);
    $d['historique'] = $h->fetchAll();
    $d['acces'] = chargerAcces($id);
    return $d;
}

function sansAccents(string $s): string
{
    $map = ['à'=>'a','â'=>'a','ä'=>'a','á'=>'a','ç'=>'c','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','î'=>'i','ï'=>'i','í'=>'i',
            'ô'=>'o','ö'=>'o','ó'=>'o','ù'=>'u','û'=>'u','ü'=>'u','ú'=>'u','ÿ'=>'y','ñ'=>'n','œ'=>'oe','æ'=>'ae'];
    return strtr(mb_strtolower($s, 'UTF-8'), $map);
}

function identifiant(array $d, string $type): string
{
    $base = preg_replace('/[^a-z0-9.\-]+/', '-', sansAccents($d['prenom'] . '.' . $d['nom']));
    if ($type === 'MAIL') {
        return $d['email'] !== '' ? $d['email'] : $base . '@flaktgroup.example';
    }
    return $type === 'AD' ? $base : $base . '-' . strtolower($type);
}

// ---------- Actions ----------
function actionDossiers(): void
{
    if (isset($_GET['id']) && $_GET['id'] !== '') {
        $d = chargerDossier((int)$_GET['id']);
        if (!$d) {
            erreur(404, 'INTROUVABLE', 'Dossier introuvable.');
        }
        repondre($d);
    }

    $sql = 'SELECT id FROM dossiers WHERE 1=1';
    $params = [];
    $statut = texte($_GET, 'statut');
    if ($statut !== '') {
        $sql .= ' AND statut = ?';
        $params[] = strtoupper($statut);
    }
    $q = texte($_GET, 'q');
    if ($q !== '') {
        $sql .= " AND CONCAT_WS(' ', prenom, nom, poste, service, manager_nom, email) LIKE ?";
        $params[] = '%' . $q . '%';
    }
    $sql .= ' ORDER BY updated_at DESC, id DESC';
    $st = db()->prepare($sql);
    $st->execute($params);
    $liste = [];
    foreach ($st->fetchAll() as $ligne) {
        $liste[] = chargerDossier((int)$ligne['id']);
    }
    repondre($liste);
}

function actionCreer(): void
{
    $c = corps();
    $role = roleDe($c);
    if ($role !== ROLE_CREATEUR) {
        erreur(403, 'ROLE_INTERDIT', "Seuls les RH peuvent créer une demande d'arrivée.");
    }
    $champs = [
        'prenom' => 'Le prénom', 'nom' => 'Le nom', 'email' => "L'email", 'poste' => 'Le poste',
        'service' => 'Le service', 'manager_nom' => 'Le manager', 'date_arrivee' => "La date d'arrivée",
    ];
    foreach ($champs as $cle => $libelle) {
        if (texte($c, $cle) === '') {
            erreur(400, 'VALIDATION', "$libelle est obligatoire.");
        }
    }
    $email = strtolower(texte($c, 'email'));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        erreur(400, 'VALIDATION', "Format d'email invalide.");
    }
    if (!dateValide(texte($c, 'date_arrivee'))) {
        erreur(400, 'VALIDATION', "Date d'arrivée invalide (format AAAA-MM-JJ).");
    }
    $doublon = db()->prepare("SELECT COUNT(*) FROM dossiers WHERE LOWER(email) = ? AND statut <> 'FERME'");
    $doublon->execute([$email]);
    if ((int)$doublon->fetchColumn() > 0) {
        erreur(400, 'VALIDATION', 'Un dossier actif existe déjà avec cet email.');
    }

    $materiel = $c['materiel'] ?? [];
    if (is_string($materiel)) {
        $materiel = array_filter(array_map('trim', explode(',', $materiel)));
    }
    $commentaire = texte($c, 'commentaire') ?: null;

    $pdo = db();
    $pdo->beginTransaction();
    $ins = $pdo->prepare(
        'INSERT INTO dossiers (nom, prenom, email, poste, service, manager_nom, statut, date_arrivee, materiel, commentaire)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $ins->execute([
        texte($c, 'nom'), texte($c, 'prenom'), $email, texte($c, 'poste'), texte($c, 'service'),
        texte($c, 'manager_nom'), 'DEMANDE_CREEE', texte($c, 'date_arrivee'),
        json_encode(array_values((array)$materiel), JSON_UNESCAPED_UNICODE), $commentaire,
    ]);
    $id = (int)$pdo->lastInsertId();
    $pdo->prepare('INSERT INTO historique (dossier_id, statut, role, commentaire) VALUES (?, ?, ?, ?)')
        ->execute([$id, 'DEMANDE_CREEE', $role, $commentaire]);
    $pdo->commit();

    repondre(chargerDossier($id), 201);
}

function actionEtape(): void
{
    $c = corps();
    $role = roleDe($c);
    $id = (int)($c['id'] ?? 0);
    $cible = strtoupper(texte($c, 'statut_cible') ?: texte($c, 'statut'));
    $d = chargerDossier($id);
    if (!$d) {
        erreur(404, 'INTROUVABLE', 'Dossier introuvable.');
    }
    $actuel = $d['statut'];
    if (!isset(TRANSITIONS[$actuel][$cible])) {
        erreur(409, 'TRANSITION_INVALIDE', "Passage de $actuel à $cible impossible.");
    }
    if (!in_array($role, TRANSITIONS[$actuel][$cible], true)) {
        erreur(403, 'ROLE_INTERDIT', "Le rôle $role ne peut pas faire cette étape.");
    }

    $commentaire = texte($c, 'commentaire') ?: null;
    $dateDepart = texte($c, 'date_depart') ?: null;
    if ($cible === 'EN_PAUSE_INVESTISSEMENT' && $commentaire === null) {
        erreur(400, 'VALIDATION', 'Le motif de la mise en pause est obligatoire.');
    }
    if ($cible === 'DEPART_DECLARE' && ($dateDepart === null || !dateValide($dateDepart))) {
        erreur(400, 'VALIDATION', 'La date de départ est obligatoire (format AAAA-MM-JJ).');
    }
    if ($cible === 'FERME' && !filter_var($c['materiel_restitue'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
        erreur(400, 'VALIDATION', 'Le matériel doit être restitué avant la fermeture.');
    }

    $pdo = db();
    $pdo->beginTransaction();
    // « AND statut = ? » : si une autre appli a modifié le dossier entre-temps, rien n'est mis à jour.
    $maj = $pdo->prepare(
        'UPDATE dossiers SET statut = ?, date_depart = COALESCE(?, date_depart) WHERE id = ? AND statut = ?'
    );
    $maj->execute([$cible, $dateDepart, $id, $actuel]);
    if ($maj->rowCount() === 0) {
        $pdo->rollBack();
        erreur(409, 'TRANSITION_INVALIDE', 'Le dossier a été modifié entre-temps. Rechargez-le.');
    }
    $pdo->prepare('INSERT INTO historique (dossier_id, statut, role, commentaire) VALUES (?, ?, ?, ?)')
        ->execute([$id, $cible, $role, $commentaire]);
    $pdo->commit();

    repondre(chargerDossier($id));
}

function actionAcces(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
        $id = (int)($_GET['id'] ?? 0);
        if (!chargerDossier($id)) {
            erreur(404, 'INTROUVABLE', 'Dossier introuvable.');
        }
        repondre(chargerAcces($id));
    }

    $c = corps();
    $role = roleDe($c);
    if ($role !== 'IT') {
        erreur(403, 'ROLE_INTERDIT', "Seule l'IT peut gérer les accès.");
    }
    $id = (int)($c['id'] ?? 0);
    $type = strtoupper(texte($c, 'type'));
    $etat = strtoupper(texte($c, 'etat'));
    if (!in_array($type, TYPES_ACCES, true) || !in_array($etat, ETATS_ACCES, true)) {
        erreur(400, 'VALIDATION', 'Type ou état d\'accès invalide.');
    }
    $d = chargerDossier($id);
    if (!$d) {
        erreur(404, 'INTROUVABLE', 'Dossier introuvable.');
    }
    db()->prepare(
        'INSERT INTO acces (dossier_id, type, etat, identifiant) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE etat = VALUES(etat), `date` = NOW()'
    )->execute([$id, $type, $etat, identifiant($d, $type)]);

    repondre(chargerAcces($id));
}

function actionSupprimer(): void
{
    $c = corps();
    $role = roleDe($c);
    if ($role !== ROLE_CREATEUR) {
        erreur(403, 'ROLE_INTERDIT', 'Seuls les RH peuvent supprimer un membre.');
    }
    $id = (int)($c['id'] ?? 0);
    if (!chargerDossier($id)) {
        erreur(404, 'INTROUVABLE', 'Dossier introuvable.');
    }
    // historique et acces sont supprimés automatiquement (ON DELETE CASCADE)
    db()->prepare('DELETE FROM dossiers WHERE id = ?')->execute([$id]);
    repondre(['id' => $id]);
}

// ---------- Routeur ----------
try {
    $action = $_GET['action'] ?? '';
    $methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    switch ($action) {
        case 'dossiers':
            actionDossiers();
            break;
        case 'creer':
            if ($methode !== 'POST') erreur(405, 'VALIDATION', 'Utiliser POST.');
            actionCreer();
            break;
        case 'etape':
            if ($methode !== 'POST') erreur(405, 'VALIDATION', 'Utiliser POST.');
            actionEtape();
            break;
        case 'acces':
            actionAcces();
            break;
        case 'supprimer':
            if ($methode !== 'POST') erreur(405, 'VALIDATION', 'Utiliser POST.');
            actionSupprimer();
            break;
        default:
            erreur(400, 'VALIDATION', 'Action inconnue. Actions : dossiers, creer, etape, acces, supprimer.');
    }
} catch (PDOException $e) {
    if (db_en_transaction()) {
        db()->rollBack();
    }
    erreur(500, 'SERVEUR', $CONFIG['debug'] ? 'Erreur base de données : ' . $e->getMessage()
        : 'Erreur base de données.');
} catch (Throwable $e) {
    erreur(500, 'SERVEUR', $CONFIG['debug'] ? 'Erreur serveur : ' . $e->getMessage() : 'Erreur serveur.');
}

function db_en_transaction(): bool
{
    try {
        return db()->inTransaction();
    } catch (Throwable $e) {
        return false;
    }
}
