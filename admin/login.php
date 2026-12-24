<?php
require __DIR__ . '/inc/start.php';

const MAX_VERSUCHE = 5;      // danach 15 Minuten Pause
const PAUSE = 900;

if (isset($_POST['abmelden'])) {
    csrf_pruefen();
    $_SESSION = [];
    session_regenerate_id(true);
    meldung('Du bist abgemeldet.');
    weiter('login.php');
}
if (angemeldet()) weiter('index.php');

try {
    if (!abfrage('SELECT COUNT(*) FROM benutzer')->fetchColumn()) weiter('einrichten.php');
} catch (PDOException) {
    weiter('einrichten.php');   // Tabellen gibt es noch nicht
}

$fehler = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_pruefen();
    $wer = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');   // IP nur verschlüsselt speichern
    abfrage('DELETE FROM login_versuche WHERE zeit < ?', [time() - PAUSE]);
    if (abfrage('SELECT COUNT(*) FROM login_versuche WHERE wer = ?', [$wer])->fetchColumn() >= MAX_VERSUCHE) {
        $fehler = 'Zu viele Versuche. Bitte warte 15 Minuten.';
    } else {
        // vor dem Prüfen zählen, damit viele gleichzeitige Versuche nichts bringen
        abfrage('INSERT INTO login_versuche (wer, zeit) VALUES (?, ?)', [$wer, time()]);
        $b = abfrage('SELECT * FROM benutzer WHERE name = ?', [feld('name', 60)])->fetch();
        $passwort = is_string($_POST['passwort'] ?? null) ? $_POST['passwort'] : '';
        // auch bei falschem Namen rechnen, damit man an der Dauer nichts ablesen kann
        $richtig = password_verify($passwort, $b['passwort'] ?? password_hash('gibt es nicht', PASSWORD_DEFAULT));
        if ($b && $richtig) {
            abfrage('DELETE FROM login_versuche WHERE wer = ?', [$wer]);
            session_regenerate_id(true);
            unset($_SESSION['csrf']);
            $_SESSION['benutzer'] = (int) $b['id'];
            $_SESSION['zuletzt'] = time();
            weiter('index.php');
        }
        $fehler = 'Name oder Passwort stimmt nicht.';
    }
}

kopf('Anmelden', false);
?>
<form class="karte schmal" method="post">
  <h1>Hoi Leo</h1>
  <?php if ($fehler): ?><p class="fehler" role="alert"><?= e($fehler) ?></p><?php endif ?>
  <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
  <label>Benutzername<input name="name" required maxlength="60" autocomplete="username" autofocus></label>
  <label>Passwort<input type="password" name="passwort" required autocomplete="current-password"></label>
  <button>Anmelden</button>
</form>
<?php fuss();
