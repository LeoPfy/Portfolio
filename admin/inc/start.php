<?php
// Wird von jeder CMS-Seite zuerst geladen: Einstellungen, Datenbank, Login, Hilfsfunktionen
declare(strict_types=1);

const WURZEL = __DIR__ . '/../..';               // Hauptordner der Webseite
const UPLOADS = WURZEL . '/uploads';
const PROJEKTE_JSON = WURZEL . '/data/projekte.json';

ini_set('display_errors', '0');                  // Fehlerdetails nie öffentlich zeigen (stehen im Server-Log)
date_default_timezone_set('Europe/Zurich');

header("Content-Security-Policy: default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

// ---------- Einstellungen ----------
function einstellungen(): array
{
    static $config = null;
    if ($config !== null) return $config;
    // zuerst ausserhalb des Web-Ordners suchen (sicherer), sonst im Hauptordner der Webseite
    foreach ([dirname(__DIR__, 4) . '/portfolio-config.php', dirname(__DIR__, 2) . '/config.php'] as $datei) {
        if (@is_file($datei)) return $config = require $datei;
    }
    http_response_code(500);
    exit('Die Einstellungen fehlen: portfolio-config.php wurde nicht gefunden.');
}

// ---------- Datenbank ----------
function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = einstellungen();
    try {
        $pdo = new PDO("mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4", $c['db_benutzer'], $c['db_passwort'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        error_log('CMS Datenbank: ' . $e->getMessage());
        http_response_code(500);
        exit('Keine Verbindung zur Datenbank. Stimmen die Angaben in portfolio-config.php?');
    }
    return $pdo;
}

// Abfrage mit Platzhaltern (?), damit nie Eingaben direkt im SQL landen
function abfrage(string $sql, array $werte = []): PDOStatement
{
    $s = db()->prepare($sql);
    $s->execute($werte);
    return $s;
}

// ---------- Sitzung und Login ----------
session_name('portfolio_cms');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => rtrim(dirname($_SERVER['SCRIPT_NAME']), '/') . '/',
    'secure'   => ($_SERVER['HTTPS'] ?? '') !== '' && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Strict',
]);
ini_set('session.use_strict_mode', '1');
ini_set('session.gc_maxlifetime', '28800');
session_start();

function angemeldet(): bool
{
    return isset($_SESSION['benutzer']) && time() - ($_SESSION['zuletzt'] ?? 0) < 28800;   // 8 Stunden
}

function login_noetig(): void
{
    if (!angemeldet()) weiter('login.php');
    $_SESSION['zuletzt'] = time();
}

// Schutz gegen gefälschte Formulare: jedes Absenden braucht den geheimen Schlüssel dieser Sitzung
function csrf(): string
{
    return $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function csrf_pruefen(): void
{
    $geschickt = $_POST['csrf'] ?? $_SERVER['HTTP_X_CSRF'] ?? '';
    if (!is_string($geschickt) || !hash_equals(csrf(), $geschickt)) {
        http_response_code(403);
        exit('Die Sitzung ist abgelaufen. Bitte die Seite neu laden.');
    }
}

// ---------- Kleine Helfer ----------
function e(mixed $text): string
{
    return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function weiter(string $ziel): never
{
    header("Location: $ziel");
    exit;
}

function meldung(string $text): void
{
    $_SESSION['meldung'] = $text;
}

function feld(string $name, int $max = 200): string
{
    $wert = $_POST[$name] ?? '';
    return is_string($wert) ? mb_substr(trim(str_replace("\r\n", "\n", $wert)), 0, $max) : '';
}

function kopf(string $titel, bool $navigation = true): void
{
    $text = $_SESSION['meldung'] ?? '';
    unset($_SESSION['meldung']);
    ?>
<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="csrf" content="<?= e(csrf()) ?>">
  <title><?= e($titel) ?> – CMS</title>
  <link rel="stylesheet" href="admin.css">
  <script src="admin.js" defer></script>
</head>
<body>
<?php if ($navigation): ?>
  <header class="oben">
    <a class="oben__name" href="index.php">Leo Pfyl</a>
    <nav>
      <a href="index.php">Werke</a>
      <a href="kategorien.php">Kategorien</a>
      <a href="../index.html" target="_blank" rel="noopener">Webseite</a>
    </nav>
    <form method="post" action="login.php">
      <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
      <button class="leise" name="abmelden" value="1">Abmelden</button>
    </form>
  </header>
<?php endif ?>
  <main>
    <?php if ($text): ?><p class="meldung" role="status"><?= e($text) ?></p><?php endif ?>
<?php
}

function fuss(): void
{
    echo "  </main>\n</body>\n</html>\n";
}
