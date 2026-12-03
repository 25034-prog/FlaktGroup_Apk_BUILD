<?php
// Connexion MySQL. Valeurs par défaut = WAMP (utilisateur root, sans mot de passe).
// En production : NE PAS modifier ce fichier, créer plutôt api/config.local.php
// (ignoré par Git) qui renvoie un tableau avec les vraies valeurs, par exemple :
//   <?php return ['db_host' => 'mysql-monequipe.alwaysdata.net', 'db_name' => 'monequipe_flakt',
//                 'db_user' => 'monequipe', 'db_pass' => '...', 'debug' => false];

$config = [
    'db_host' => getenv('DB_HOST') ?: 'localhost',
    'db_name' => getenv('DB_NAME') ?: 'flakt_lifecycle',
    'db_user' => getenv('DB_USER') ?: 'root',
    'db_pass' => getenv('DB_PASS') ?: '',
    // true : renvoie le détail des erreurs SQL (pratique en dev, à couper en prod)
    'debug'   => true,
];

$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $config = array_merge($config, require $local);
}

return $config;
