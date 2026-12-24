<?php
// Übersicht: alle Werke, mit der Maus sortierbar
require __DIR__ . '/inc/start.php';
require __DIR__ . '/inc/werke.php';
login_noetig();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_pruefen();
    $reihenfolge = is_array($_POST['reihenfolge'] ?? null) ? array_values($_POST['reihenfolge']) : [];
    db()->beginTransaction();
    foreach ($reihenfolge as $position => $id) abfrage('UPDATE projekte SET position = ? WHERE id = ?', [$position, (int) $id]);
    db()->commit();
    veroeffentlichen();
    http_response_code(204);
    exit;
}

$werke = abfrage('SELECT id, titel, jahr, bild, sichtbar FROM projekte ORDER BY position, id DESC')->fetchAll();
$kategorien = [];
foreach (abfrage('SELECT pk.projekt_id, k.name FROM projekt_kategorie pk JOIN kategorien k ON k.id = pk.kategorie_id ORDER BY k.position, k.id') as $z) {
    $kategorien[$z['projekt_id']][] = $z['name'];
}

kopf('Werke');
?>
<div class="titelzeile">
  <h1>Werke</h1>
  <a class="knopf" href="werk.php">Neues Werk</a>
</div>
<?php if ($werke): ?>
<p class="hinweis">Zieh die Zeilen in die Reihenfolge, die du willst. Die ersten drei sichtbaren Werke stehen auf der Startseite. <span id="sortier-status" role="status"></span></p>
<ol class="liste" data-sortieren>
  <?php foreach ($werke as $w): ?>
  <li data-id="<?= (int) $w['id'] ?>" draggable="true">
    <span class="griff" aria-hidden="true">⠿</span>
    <?php if ($w['bild'] !== ''): ?><img src="../<?= e($w['bild']) ?>" alt="" loading="lazy" draggable="false"><?php else: ?><span class="ohne-bild"></span><?php endif ?>
    <a href="werk.php?id=<?= (int) $w['id'] ?>" draggable="false"><?= e($w['titel']) ?></a>
    <span class="liste__info"><?= e(implode(', ', $kategorien[$w['id']] ?? [])) ?><?= $w['jahr'] ? ' · ' . (int) $w['jahr'] : '' ?></span>
    <span class="zustand<?= $w['sichtbar'] ? ' zustand--an' : '' ?>"><?= $w['sichtbar'] ? 'sichtbar' : 'versteckt' ?></span>
    <span class="pfeile">
      <button type="button" class="leise" data-schieben="-1" aria-label="<?= e($w['titel']) ?> nach oben">↑</button>
      <button type="button" class="leise" data-schieben="1" aria-label="<?= e($w['titel']) ?> nach unten">↓</button>
    </span>
  </li>
  <?php endforeach ?>
</ol>
<?php else: ?>
<p class="karte">Noch keine Werke. Leg gleich das erste an.</p>
<?php endif ?>
<?php fuss();
