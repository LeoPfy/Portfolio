<?php
// Daten für die Vorschau: auch versteckte Werke, aber nur mit Login
require __DIR__ . '/inc/start.php';
require __DIR__ . '/inc/werke.php';

header('Content-Type: application/json; charset=utf-8');
if (!angemeldet()) {
    http_response_code(401);
    exit('{}');
}
echo json_encode(werke_daten(true), JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
