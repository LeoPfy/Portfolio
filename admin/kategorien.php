<?php
// Kategorien (= Filter auf der Werke-Seite) anlegen, umbenennen, sortieren, löschen
require __DIR__ . '/inc/start.php';
require __DIR__ . '/inc/werke.php';
login_noetig();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_pruefen();
    $id = (int) ($_POST['id'] ?? 0);
    $name = feld('name', 40);
    try {
        if (is_array($_POST['reihenfolge'] ?? null)) {
            foreach (array_values($_POST['reihenfolge']) as $position => $k) abfrage('UPDATE kategorien SET position = ? WHERE id = ?', [$position, (int) $k]);
            veroeffentlichen();
            http_response_code(204);
            exit;
        }
        if (isset($_POST['loeschen'])) {
            $anzahl = (int) abfrage('SELECT COUNT(*) FROM projekt_kategorie WHERE kategorie_id = ?', [$id])->fetchColumn();
            if ($anzahl) meldung("Diese Kategorie hat noch $anzahl " . ($anzahl === 1 ? 'Werk' : 'Werke') . '. Ordne sie zuerst neu zu.');
            else { abfrage('DELETE FROM kategorien WHERE id = ?', [$id]); meldung('Kategorie gelöscht.'); }
        } elseif ($name === '' || mb_strtolower($name) === 'alles') {
            meldung('Bitte einen anderen Namen eingeben. „Alles“ gibt es schon.');
        } elseif ($id) {
            abfrage('UPDATE kategorien SET name = ? WHERE id = ?', [$name, $id]);
            meldung('Kategorie umbenannt.');
        } else {
            $unten = (int) abfrage('SELECT COALESCE(MAX(position), -1) + 1 FROM kategorien')->fetchColumn();
            abfrage('INSERT INTO kategorien (name, position) VALUES (?, ?)', [$name, $unten]);
            meldung("„{$name}“ ist angelegt.");
        }
        veroeffentlichen();
    } catch (PDOException $f) {
        if ($f->getCode() !== '23000') throw $f;
        meldung("„{$name}“ gibt es schon.");
    }
    weiter('kategorien.php');
}

$kategorien = abfrage('SELECT k.id, k.name, COUNT(pk.projekt_id) AS anzahl FROM kategorien k LEFT JOIN projekt_kategorie pk ON pk.kategorie_id = k.id GROUP BY k.id, k.name, k.position ORDER BY k.position, k.id')->fetchAll();
kopf('Kategorien');
?>
<h1>Kategorien</h1>
<p class="hinweis">Das sind die Filter auf der Werke-Seite. „Alles“ kommt immer von selbst dazu. <span id="sortier-status" role="status"></span></p>
<ol class="liste" data-sortieren>
  <?php foreach ($kategorien as $k): ?>
  <li data-id="<?= (int) $k['id'] ?>" draggable="true">
    <span class="griff" aria-hidden="true">⠿</span>
    <form method="post" class="zeile">
      <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
      <input type="hidden" name="id" value="<?= (int) $k['id'] ?>">
      <input name="name" value="<?= e($k['name']) ?>" maxlength="40" required aria-label="Name der Kategorie">
      <span class="liste__info"><?= (int) $k['anzahl'] ?> <?= (int) $k['anzahl'] === 1 ? 'Werk' : 'Werke' ?></span>
      <button class="zweit">Umbenennen</button>
      <button class="leise rot" name="loeschen" value="1">Löschen</button>
    </form>
    <span class="pfeile">
      <button type="button" class="leise" data-schieben="-1" aria-label="<?= e($k['name']) ?> nach oben">↑</button>
      <button type="button" class="leise" data-schieben="1" aria-label="<?= e($k['name']) ?> nach unten">↓</button>
    </span>
  </li>
  <?php endforeach ?>
</ol>
<form method="post" class="karte zeile">
  <input type="hidden" name="csrf" value="<?= e(csrf()) ?>">
  <input name="name" placeholder="Neue Kategorie" maxlength="40" required aria-label="Neue Kategorie">
  <button>Hinzufügen</button>
</form>
<?php fuss();
