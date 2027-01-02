<?php
// Einmalig: Tabellen anlegen, Login erstellen und die bisherigen Werke übernehmen.
// Sobald es ein Login gibt, macht diese Seite nichts mehr.
require __DIR__ . '/inc/start.php';
require __DIR__ . '/inc/werke.php';

$tabellen = [
    'CREATE TABLE IF NOT EXISTS benutzer (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(60) NOT NULL UNIQUE,
        passwort VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS login_versuche (
        id INT AUTO_INCREMENT PRIMARY KEY,
        wer CHAR(64) NOT NULL,
        zeit INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS projekte (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(100) NOT NULL UNIQUE,
        titel VARCHAR(120) NOT NULL,
        notiz VARCHAR(120) NOT NULL,
        beschreibung TEXT NOT NULL,
        jahr INT NULL,
        tools VARCHAR(200) NOT NULL,
        auftraggeber VARCHAR(200) NOT NULL,
        bild VARCHAR(200) NOT NULL,
        video VARCHAR(200) NOT NULL,
        sichtbar INT NOT NULL,
        position INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS medien (
        id INT AUTO_INCREMENT PRIMARY KEY,
        projekt_id INT NOT NULL,
        art VARCHAR(10) NOT NULL,
        datei VARCHAR(200) NOT NULL,
        titel VARCHAR(80) NOT NULL DEFAULT \'\',
        position INT NOT NULL,
        FOREIGN KEY (projekt_id) REFERENCES projekte(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS kategorien (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(40) NOT NULL UNIQUE,
        position INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
    'CREATE TABLE IF NOT EXISTS projekt_kategorie (
        projekt_id INT NOT NULL,
        kategorie_id INT NOT NULL,
        PRIMARY KEY (projekt_id, kategorie_id),
        FOREIGN KEY (projekt_id) REFERENCES projekte(id) ON DELETE CASCADE,
        FOREIGN KEY (kategorie_id) REFERENCES kategorien(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
];
foreach ($tabellen as $sql) db()->exec($sql);

if (abfrage('SELECT COUNT(*) FROM benutzer')->fetchColumn() > 0) weiter('login.php');

$fehler = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_pruefen();
    $code = (string) (einstellungen()['einrichtungscode'] ?? '');
    $passwort = is_string($_POST['passwort'] ?? null) ? $_POST['passwort'] : '';
    $name = feld('name', 60);
    if (strlen($code) < 12) $fehler = 'In portfolio-config.php fehlt der Einrichtungscode (mindestens 12 Zeichen).';
    elseif (!hash_equals($code, feld('code'))) { sleep(2); $fehler = 'Der Einrichtungscode stimmt nicht.'; }
    elseif ($name === '') $fehler = 'Bitte einen Benutzernamen eingeben.';
    elseif (mb_strlen($passwort) < 12) $fehler = 'Das Passwort braucht mindestens 12 Zeichen.';
    elseif ($passwort !== ($_POST['passwort2'] ?? '')) $fehler = 'Die beiden Passwörter sind nicht gleich.';
    else {
        db()->beginTransaction();
        if (!abfrage('SELECT COUNT(*) FROM kategorien')->fetchColumn()) {
            foreach (['Animation', 'Illustration', 'Grafik', 'Web', 'Anderes'] as $i => $k) {
                abfrage('INSERT INTO kategorien (name, position) VALUES (?, ?)', [$k, $i]);
            }
        }
        if (!abfrage('SELECT COUNT(*) FROM projekte')->fetchColumn()) bisherige_uebernehmen();
        abfrage('INSERT INTO benutzer (name, passwort) VALUES (?, ?)', [$name, password_hash($passwort, PASSWORD_DEFAULT)]);
        db()->commit();
        upload_ordner();
        veroeffentlichen();
        meldung('Alles eingerichtet. Du kannst dich jetzt anmelden.');
        weiter('login.php');
    }
}

function bisherige_uebernehmen(): void
{
    $daten = json_decode((string) @file_get_contents(PROJEKTE_JSON), true);
    foreach ($daten['projekte'] ?? [] as $i => $p) {
        abfrage('INSERT INTO projekte (slug, titel, notiz, beschreibung, jahr, tools, auftraggeber, bild, video, sichtbar, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)', [
            $p['slug'], $p['titel'], $p['notiz'] ?? '', $p['beschreibung'] ?? '', $p['jahr'] ?? null,
            $p['tools'] ?? '', $p['auftraggeber'] ?? '', $p['bild'], '', $i,
        ]);
        $id = (int) db()->lastInsertId();
        foreach (['bild' => 'bilder', 'skizze' => 'skizzen', 'seite' => 'seiten'] as $art => $liste) {
            foreach ($p[$liste] ?? [] as $n => $datei) abfrage('INSERT INTO medien (projekt_id, art, datei, position) VALUES (?, ?, ?, ?)', [$id, $art, $datei, $n]);
        }
        foreach ($p['videos'] ?? [] as $n => $v) abfrage("INSERT INTO medien (projekt_id, art, datei, titel, position) VALUES (?, 'video', ?, ?, ?)", [$id, $v['datei'], $v['titel'] ?? '', $n]);
        foreach ($p['kategorien'] ?? [] as $k) {
            abfrage('INSERT INTO projekt_kategorie (projekt_id, kategorie_id) SELECT ?, id FROM kategorien WHERE name = ?', [$id, $k]);
        }
    }
}

kopf('Einrichten', false);
?>
<form class="karte schmal" method="post">
  <h1>CMS einrichten</h1>
  <p>Das machst du nur einmal. Wähl ein Passwort, das du sonst nirgends brauchst.</p>
  <?php if ($fehler): ?><p class="fehler" role="alert"><?= e($fehler) ?></p><?php endif ?>
  <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
  <label>Einrichtungscode <small>steht in portfolio-config.php</small><input type="password" name="code" required autocomplete="off"></label>
  <label>Benutzername<input name="name" value="<?= e(feld('name', 60)) ?>" required maxlength="60" autocomplete="username"></label>
  <label>Passwort <small>mindestens 12 Zeichen</small><input type="password" name="passwort" required minlength="12" autocomplete="new-password"></label>
  <label>Passwort wiederholen<input type="password" name="passwort2" required minlength="12" autocomplete="new-password"></label>
  <button>Einrichten</button>
</form>
<?php fuss();
