<?php
// Ein Werk anlegen, bearbeiten oder löschen
require __DIR__ . '/inc/start.php';
require __DIR__ . '/inc/werke.php';
login_noetig();

$id = (int) ($_GET['id'] ?? 0);
$werk = ['titel' => '', 'notiz' => '', 'beschreibung' => '', 'jahr' => date('Y'), 'tools' => '', 'auftraggeber' => '', 'bild' => '', 'video' => '', 'sichtbar' => 0];
$bilder = $skizzen = $seiten = $videos = $gewaehlt = [];
datenbank_aktualisieren();

if ($id) {
    $werk = abfrage('SELECT * FROM projekte WHERE id = ?', [$id])->fetch();
    if (!$werk) { meldung('Dieses Werk gibt es nicht mehr.'); weiter('index.php'); }
    $bilder = abfrage("SELECT datei FROM medien WHERE projekt_id = ? AND art = 'bild' ORDER BY position, id", [$id])->fetchAll(PDO::FETCH_COLUMN);
    $skizzen = abfrage("SELECT datei FROM medien WHERE projekt_id = ? AND art = 'skizze' ORDER BY position, id", [$id])->fetchAll(PDO::FETCH_COLUMN);
    $seiten = abfrage("SELECT datei FROM medien WHERE projekt_id = ? AND art = 'seite' ORDER BY position, id", [$id])->fetchAll(PDO::FETCH_COLUMN);
    $videos = abfrage("SELECT datei, titel FROM medien WHERE projekt_id = ? AND art = 'video' ORDER BY position, id", [$id])->fetchAll(PDO::FETCH_ASSOC);
    $gewaehlt = array_map('intval', abfrage('SELECT kategorie_id FROM projekt_kategorie WHERE projekt_id = ?', [$id])->fetchAll(PDO::FETCH_COLUMN));
}
$alle_kategorien = abfrage('SELECT id, name FROM kategorien ORDER BY position, id')->fetchAll();

$fehler = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_pruefen();

    if (isset($_POST['loeschen']) && $id) {
        abfrage('DELETE FROM projekte WHERE id = ?', [$id]);
        veroeffentlichen();
        meldung('„' . $werk['titel'] . '“ ist gelöscht.');
        weiter('index.php');
    }

    $dateien = fn(string $name) => array_values(array_filter(
        is_array($_POST[$name] ?? null) ? $_POST[$name] : [],
        fn($d) => is_string($d) && datei_ok($d)
    ));
    $jahr = feld('jahr', 4);
    $werk = [
        'titel' => feld('titel', 120), 'notiz' => feld('notiz', 120), 'beschreibung' => feld('beschreibung', 10000),
        'jahr' => $jahr, 'tools' => feld('tools'), 'auftraggeber' => feld('auftraggeber'),
        'bild' => $dateien('bild')[0] ?? '',
        'video' => '',   // alte Spalte für ein einzelnes Video, die Videos stehen jetzt in "medien"
        'sichtbar' => isset($_POST['sichtbar']) ? 1 : 0,
    ];
    $videos = [];
    $videotitel = is_array($_POST['videotitel'] ?? null) ? $_POST['videotitel'] : [];
    foreach (is_array($_POST['videos'] ?? null) ? $_POST['videos'] : [] as $n => $d) {
        if (!is_string($d) || !datei_ok($d, true)) continue;
        $t = $videotitel[$n] ?? '';
        $videos[] = ['datei' => $d, 'titel' => is_string($t) ? mb_substr(trim($t), 0, 80) : ''];
    }
    $bilder = $dateien('bilder');
    $skizzen = $dateien('skizzen');
    $seiten = $dateien('seiten');
    $gewaehlt = array_values(array_intersect(
        array_map('intval', array_column($alle_kategorien, 'id')),
        array_map('intval', is_array($_POST['kategorien'] ?? null) ? $_POST['kategorien'] : [])
    ));

    if ($werk['titel'] === '') $fehler[] = 'Der Titel fehlt.';
    if ($jahr !== '' && !preg_match('~^(19|20)\d\d$~D', $jahr)) $fehler[] = 'Das Jahr braucht vier Ziffern, zum Beispiel 2026.';
    if ($werk['sichtbar'] && $werk['bild'] === '') $fehler[] = 'Zum Veröffentlichen fehlt noch das Titelbild.';
    if ($werk['sichtbar'] && !$gewaehlt) $fehler[] = 'Zum Veröffentlichen fehlt noch eine Kategorie.';

    if (!$fehler) {
        $werte = [$werk['titel'], $werk['notiz'], $werk['beschreibung'], $jahr === '' ? null : (int) $jahr, $werk['tools'], $werk['auftraggeber'], $werk['bild'], $werk['video'], $werk['sichtbar']];
        db()->beginTransaction();
        if ($id) {
            // Die Adresse (slug) bleibt gleich, damit schon geteilte Links weiter funktionieren
            abfrage('UPDATE projekte SET titel = ?, notiz = ?, beschreibung = ?, jahr = ?, tools = ?, auftraggeber = ?, bild = ?, video = ?, sichtbar = ? WHERE id = ?', [...$werte, $id]);
        } else {
            $oben = (int) abfrage('SELECT COALESCE(MIN(position), 1) - 1 FROM projekte')->fetchColumn();   // neue Werke zuoberst
            abfrage('INSERT INTO projekte (titel, notiz, beschreibung, jahr, tools, auftraggeber, bild, video, sichtbar, slug, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [...$werte, slug_fuer($werk['titel'], 0), $oben]);
            $id = (int) db()->lastInsertId();
        }
        abfrage('DELETE FROM medien WHERE projekt_id = ?', [$id]);
        foreach (['bild' => $bilder, 'skizze' => $skizzen, 'seite' => $seiten] as $art => $liste) {
            foreach ($liste as $n => $datei) abfrage('INSERT INTO medien (projekt_id, art, datei, position) VALUES (?, ?, ?, ?)', [$id, $art, $datei, $n]);
        }
        foreach ($videos as $n => $v) abfrage("INSERT INTO medien (projekt_id, art, datei, titel, position) VALUES (?, 'video', ?, ?, ?)", [$id, $v['datei'], $v['titel'], $n]);
        abfrage('DELETE FROM projekt_kategorie WHERE projekt_id = ?', [$id]);
        foreach ($gewaehlt as $k) abfrage('INSERT INTO projekt_kategorie (projekt_id, kategorie_id) VALUES (?, ?)', [$id, $k]);
        db()->commit();
        veroeffentlichen();

        if (isset($_POST['vorschau'])) {
            $slug = abfrage('SELECT slug FROM projekte WHERE id = ?', [$id])->fetchColumn();
            weiter('../projekt.html?p=' . rawurlencode($slug) . '&vorschau=' . $id);
        }
        meldung($werk['sichtbar'] ? 'Gespeichert. Das Werk ist auf der Webseite.' : 'Gespeichert. Das Werk ist noch versteckt.');
        weiter("werk.php?id=$id");
    }
}

// Ein Feld zum Hochladen; die Pfade der Dateien stecken in versteckten Formularfeldern
function upload_feld(string $titel, string $hilfe, string $name, array $dateien, bool $mehrere, bool $video = false): void
{
    ?>
  <div class="upload" data-name="<?= e($name) ?>" data-mehrere="<?= $mehrere ? 1 : 0 ?>" data-video="<?= $video ? 1 : 0 ?>">
    <h2><?= e($titel) ?> <small><?= e($hilfe) ?></small></h2>
    <ul class="upload__liste">
      <?php foreach ($dateien as $eintrag): $d = $video ? $eintrag['datei'] : $eintrag ?>
      <li draggable="<?= $mehrere ? 'true' : 'false' ?>">
        <?php if ($video): ?><video src="../<?= e($d) ?>" muted controls preload="metadata"></video><?php else: ?><img src="../<?= e($d) ?>" alt="" draggable="false"><?php endif ?>
        <input type="hidden" name="<?= e($name) ?>[]" value="<?= e($d) ?>">
        <?php if ($video): ?><input class="videotitel" name="videotitel[]" value="<?= e($eintrag['titel']) ?>" maxlength="80" placeholder="Titel (freiwillig)" aria-label="Titel des Videos"><?php endif ?>
        <button type="button" class="weg" aria-label="Entfernen">×</button>
      </li>
      <?php endforeach ?>
    </ul>
    <label class="ablage">
      <input type="file" accept="<?= $video ? 'video/mp4' : 'image/jpeg,image/png,image/webp' ?>" <?= $mehrere ? 'multiple' : '' ?>>
      <span>Hierher ziehen oder klicken</span>
    </label>
    <p class="fehler" role="alert" hidden></p>
  </div>
<?php
}

kopf($id ? $werk['titel'] : 'Neues Werk');
?>
<a class="zurueck" href="index.php">← alle Werke</a>
<h1><?= $id ? e($werk['titel']) : 'Neues Werk' ?></h1>
<?php foreach ($fehler as $f): ?><p class="fehler" role="alert"><?= e($f) ?></p><?php endforeach ?>

<form method="post" class="werk" data-werk>
  <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
  <div class="karte">
    <label>Titel<input name="titel" value="<?= e($werk['titel']) ?>" required maxlength="120"></label>
    <label>Kurze Notiz <small>ein paar Worte, stehen unter dem Bild</small><input name="notiz" value="<?= e($werk['notiz']) ?>" maxlength="120"></label>
    <label>Beschreibung <small>der längere Text auf der Seite des Werks</small><textarea name="beschreibung" rows="7" maxlength="10000"><?= e($werk['beschreibung']) ?></textarea></label>
    <fieldset>
      <legend>Kategorien <small>auch mehrere</small></legend>
      <?php foreach ($alle_kategorien as $k): ?>
      <label class="haken"><input type="checkbox" name="kategorien[]" value="<?= (int) $k['id'] ?>" <?= in_array((int) $k['id'], $gewaehlt, true) ? 'checked' : '' ?>> <?= e($k['name']) ?></label>
      <?php endforeach ?>
    </fieldset>
    <div class="drei">
      <label>Jahr<input name="jahr" value="<?= e($werk['jahr']) ?>" inputmode="numeric" maxlength="4"></label>
      <label>Tools<input name="tools" value="<?= e($werk['tools']) ?>" maxlength="200"></label>
      <label>Auftraggeber<input name="auftraggeber" value="<?= e($werk['auftraggeber']) ?>" maxlength="200"></label>
    </div>
  </div>
  <div class="karte">
    <?php
    upload_feld('Titelbild', 'JPG, PNG oder WebP', 'bild', $werk['bild'] !== '' ? [$werk['bild']] : [], false);
    upload_feld('Videos', 'MP4, auch mehrere. Eines erscheint gross über dem Text, mehrere nebeneinander', 'videos', $videos, true, true);
    upload_feld('Weitere Bilder', 'mehrere aufs Mal, Reihenfolge durch Ziehen', 'bilder', $bilder, true);
    upload_feld('Skizzen', 'erscheinen unter „So fing es an“', 'skizzen', $skizzen, true);
    upload_feld('Seiten zum Blättern', 'für Broschüren: alle Seiten einzeln, sortiert nach der Nummer im Dateinamen', 'seiten', $seiten, true);
    ?>
  </div>
  <div class="leiste">
    <label class="schalter"><input type="checkbox" name="sichtbar" value="1" <?= $werk['sichtbar'] ? 'checked' : '' ?>> Auf der Webseite sichtbar</label>
    <button name="vorschau" value="1" class="zweit">Speichern und Vorschau</button>
    <button name="speichern" value="1">Speichern</button>
  </div>
</form>

<?php if ($id): ?>
<form method="post" class="loeschen" data-bestaetigen="Dieses Werk wirklich löschen? Das lässt sich nicht rückgängig machen.">
  <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
  <button name="loeschen" value="1" class="leise rot">Werk löschen</button>
</form>
<?php endif ?>
<?php fuss();
