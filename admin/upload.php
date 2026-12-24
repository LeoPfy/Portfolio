<?php
// Nimmt eine Datei in Stücken entgegen (so spielt das Upload-Limit des Servers keine Rolle),
// prüft sie und speichert sie unter einem zufälligen Namen in uploads/.
require __DIR__ . '/inc/start.php';
require __DIR__ . '/inc/werke.php';

const MAX_BILD = 40 * 1024 * 1024;
const MAX_VIDEO = 300 * 1024 * 1024;
const MAX_STUECK = 3 * 1024 * 1024;
const MAX_KANTE = 2000;              // Pixel, grössere Bilder werden verkleinert
const MAX_PIXEL = 50_000_000;

function antwort(array $daten, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    exit(json_encode($daten, JSON_UNESCAPED_UNICODE));
}

if (!angemeldet()) antwort(['fehler' => 'Du bist nicht mehr angemeldet.'], 401);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(['fehler' => 'Falscher Aufruf.'], 405);
csrf_pruefen();
$_SESSION['zuletzt'] = time();
upload_ordner();

$start = (int) ($_GET['start'] ?? 0);
$video = ($_GET['video'] ?? '') === '1';
if ($start === 0) $_SESSION['upload'] = bin2hex(random_bytes(16));   // der Name kommt nie vom Browser
$name = $_SESSION['upload'] ?? '';
if ($name === '') antwort(['fehler' => 'Upload bitte nochmals starten.'], 400);
$teil = UPLOADS . "/tmp/$name.teil";

$stueck = file_get_contents('php://input', false, null, 0, MAX_STUECK + 1);
$bisher = is_file($teil) ? filesize($teil) : 0;
if ($stueck === false || $stueck === '' || strlen($stueck) > MAX_STUECK || $start !== $bisher) antwort(['fehler' => 'Beim Hochladen ist etwas verloren gegangen. Bitte nochmals.'], 400);
if ($bisher + strlen($stueck) > ($video ? MAX_VIDEO : MAX_BILD)) {
    @unlink($teil);
    antwort(['fehler' => $video ? 'Das Video ist zu gross (höchstens 300 MB).' : 'Das Bild ist zu gross (höchstens 40 MB).'], 413);
}
if (file_put_contents($teil, $stueck, FILE_APPEND | LOCK_EX) !== strlen($stueck)) antwort(['fehler' => 'Der Server konnte die Datei nicht speichern.'], 500);
if (($_GET['ende'] ?? '') !== '1') antwort(['ok' => true]);

unset($_SESSION['upload']);
try {
    $datei = $video ? video_speichern($teil, $name) : bild_speichern($teil, $name);
} finally {
    if (is_file($teil)) @unlink($teil);
}
antwort(['datei' => $datei]);

function video_speichern(string $teil, string $name): string
{
    // nach dem Inhalt gehen, nicht nach der Endung
    $anfang = (string) file_get_contents($teil, false, null, 0, 12);
    $typ = (new finfo(FILEINFO_MIME_TYPE))->file($teil);
    if (substr($anfang, 4, 4) !== 'ftyp' || !in_array($typ, ['video/mp4', 'video/x-m4v'], true)) antwort_und_weg($teil, 'Das ist kein MP4-Video.');
    rename($teil, UPLOADS . "/$name.mp4");
    chmod(UPLOADS . "/$name.mp4", 0644);
    return "uploads/$name.mp4";
}

// Jedes Bild wird neu gespeichert: kleiner, ohne versteckte Daten (z. B. Aufnahmeort) und sicher ohne Code
function bild_speichern(string $teil, string $name): string
{
    ini_set('memory_limit', '512M');
    $info = @getimagesize($teil);
    $erlaubt = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'];
    if (!$info || !isset($erlaubt[$info[2]])) antwort_und_weg($teil, 'Bitte ein JPG, PNG oder WebP nehmen.');
    if ($info[0] * $info[1] > MAX_PIXEL) antwort_und_weg($teil, 'Das Bild hat zu viele Pixel. Bitte etwas kleiner exportieren.');
    $bild = @$erlaubt[$info[2]]($teil);
    if (!$bild) antwort_und_weg($teil, 'Dieses Bild lässt sich nicht lesen.');

    // Handyfotos sind oft gedreht gespeichert
    if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $drehen = [3 => 180, 6 => -90, 8 => 90][@exif_read_data($teil)['Orientation'] ?? 0] ?? 0;
        if ($drehen) $bild = imagerotate($bild, $drehen, 0);
    }
    [$b, $h] = [imagesx($bild), imagesy($bild)];
    $faktor = min(1, MAX_KANTE / max($b, $h));
    [$nb, $nh] = [max(1, (int) round($b * $faktor)), max(1, (int) round($h * $faktor))];
    $neu = imagecreatetruecolor($nb, $nh);
    imagealphablending($neu, false);     // Transparenz behalten
    imagesavealpha($neu, true);
    imagecopyresampled($neu, $bild, 0, 0, 0, 0, $nb, $nh, $b, $h);

    if (function_exists('imagewebp')) { $pfad = "uploads/$name.webp"; $ok = imagewebp($neu, WURZEL . "/$pfad", 88); }
    else { $pfad = "uploads/$name.png"; $ok = imagepng($neu, WURZEL . "/$pfad"); }
    if (!$ok) antwort_und_weg($teil, 'Das Bild konnte nicht gespeichert werden.');
    return $pfad;
}

function antwort_und_weg(string $teil, string $fehler): never
{
    @unlink($teil);
    antwort(['fehler' => $fehler], 422);
}
