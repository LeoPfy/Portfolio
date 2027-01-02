<?php
// Alles rund um die Werke: laden, veröffentlichen, Dateien
declare(strict_types=1);

// Erlaubt sind nur Dateien, die das CMS selbst gespeichert hat, und die Bilder der Webseite
function datei_ok(string $pfad, bool $video = false): bool
{
    return $video
        ? (bool) preg_match('~^uploads/[a-f0-9]{32}\.mp4$~D', $pfad)
        : (bool) preg_match('~^(uploads/[a-f0-9]{32}\.(webp|png|jpg)|assets/img/[a-z0-9/_-]+\.(webp|png|jpg))$~Di', $pfad);
}

function slug_fuer(string $titel, int $id): string
{
    $slug = strtr(mb_strtolower($titel), ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss', 'é' => 'e', 'è' => 'e', 'à' => 'a']);
    $slug = substr(trim(preg_replace('~[^a-z0-9]+~', '-', $slug), '-'), 0, 80) ?: 'werk';
    $basis = $slug;
    for ($n = 2; abfrage('SELECT 1 FROM projekte WHERE slug = ? AND id <> ?', [$slug, $id])->fetchColumn(); $n++) $slug = "$basis-$n";
    return $slug;
}

// Ergänzt ältere Datenbanken einmalig: Videos können einen Titel haben, und ein Werk kann mehrere haben
function datenbank_aktualisieren(): void
{
    if (abfrage("SHOW COLUMNS FROM medien LIKE 'titel'")->fetch()) return;
    abfrage("INSERT INTO medien (projekt_id, art, datei, position)
        SELECT p.id, 'video', p.video, 0 FROM projekte p
        WHERE p.video <> '' AND NOT EXISTS (SELECT 1 FROM medien m WHERE m.projekt_id = p.id AND m.art = 'video')");
    db()->exec("ALTER TABLE medien ADD COLUMN titel VARCHAR(80) NOT NULL DEFAULT ''");
}

// Alle Werke so, wie die Webseite sie braucht
function werke_daten(bool $mit_versteckten): array
{
    datenbank_aktualisieren();
    $kategorien = [];
    foreach (abfrage('SELECT pk.projekt_id, k.name FROM projekt_kategorie pk JOIN kategorien k ON k.id = pk.kategorie_id ORDER BY k.position, k.id') as $z) {
        $kategorien[$z['projekt_id']][] = $z['name'];
    }
    $medien = [];
    foreach (abfrage('SELECT projekt_id, art, datei, titel FROM medien ORDER BY position, id') as $z) {
        $medien[$z['projekt_id']][$z['art']][] = $z['art'] === 'video' ? ['datei' => $z['datei'], 'titel' => $z['titel']] : $z['datei'];
    }

    $werke = [];
    foreach (abfrage('SELECT * FROM projekte ORDER BY position, id DESC') as $p) {
        if (!$mit_versteckten && !$p['sichtbar']) continue;
        $werk = [
            'slug' => $p['slug'], 'titel' => $p['titel'], 'notiz' => $p['notiz'],
            'kategorien' => $kategorien[$p['id']] ?? [],
            'jahr' => $p['jahr'] === null ? null : (int) $p['jahr'],
            'bild' => $p['bild'], 'videos' => $medien[$p['id']]['video'] ?? [],
            'beschreibung' => $p['beschreibung'], 'tools' => $p['tools'], 'auftraggeber' => $p['auftraggeber'],
            'bilder' => $medien[$p['id']]['bild'] ?? [], 'skizzen' => $medien[$p['id']]['skizze'] ?? [], 'seiten' => $medien[$p['id']]['seite'] ?? [],
        ];
        $werke[] = array_filter($werk, fn($w) => $w !== null && $w !== '' && $w !== []);   // Leeres weglassen
    }
    $namen = abfrage('SELECT name FROM kategorien ORDER BY position, id')->fetchAll(PDO::FETCH_COLUMN);
    return ['kategorien' => $namen, 'projekte' => $werke];
}

// Schreibt die sichtbaren Werke in data/projekte.json. Die Webseite liest nur diese Datei.
function veroeffentlichen(): void
{
    $json = json_encode(werke_daten(false), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    if (!is_dir(dirname(PROJEKTE_JSON))) mkdir(dirname(PROJEKTE_JSON), 0755, true);
    $neu = PROJEKTE_JSON . '.neu';
    // erst daneben schreiben und dann umbenennen, damit nie eine halbe Datei online ist
    if (file_put_contents($neu, $json, LOCK_EX) === false || !rename($neu, PROJEKTE_JSON)) {
        throw new RuntimeException('data/projekte.json konnte nicht geschrieben werden');
    }
    dateien_aufraeumen();
}

// Löscht hochgeladene Dateien, die kein Werk mehr braucht (und die älter als ein Tag sind)
function dateien_aufraeumen(): void
{
    $gebraucht = array_flip(abfrage('SELECT datei FROM medien UNION SELECT bild FROM projekte UNION SELECT video FROM projekte')->fetchAll(PDO::FETCH_COLUMN));
    foreach (array_merge(glob(UPLOADS . '/*.{webp,png,jpg,mp4}', GLOB_BRACE) ?: [], glob(UPLOADS . '/tmp/*.teil') ?: []) as $datei) {
        if (!isset($gebraucht['uploads/' . basename($datei)]) && filemtime($datei) < time() - 86400) @unlink($datei);
    }
}

// Ordner für Uploads anlegen. Darin wird nie PHP ausgeführt.
function upload_ordner(): void
{
    if (!is_dir(UPLOADS . '/tmp')) mkdir(UPLOADS . '/tmp', 0755, true);
    if (!is_file(UPLOADS . '/.htaccess')) {
        file_put_contents(UPLOADS . '/.htaccess', "Options -Indexes\n<FilesMatch \"\\.(?!(webp|png|jpg|mp4)$)[^.]*$\">\n  Require all denied\n</FilesMatch>\n");
        file_put_contents(UPLOADS . '/tmp/.htaccess', "Require all denied\n");
    }
}
