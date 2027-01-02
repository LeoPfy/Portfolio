#!/usr/bin/env bash
# Probelauf des CMS mit echtem PHP und echter Datenbank. Läuft bei GitHub vor jedem Upload.
# Arbeitet nur mit einer Kopie und Testdaten, nie mit der echten Webseite.
set -euo pipefail
ORT=$(mktemp -d); SEITE=$ORT/www/seite; A=http://127.0.0.1:8099/admin; KEKS=$ORT/keks
fehler() { echo "::error::CMS-Test: $1 | PHP: $(grep "PHP " "$ORT/php.log" 2> /dev/null | tail -1)"; exit 1; }
trap 'echo "::error::CMS-Test abgebrochen in Zeile $LINENO"' ERR

for f in $(find admin config.example.php -name '*.php'); do php -l "$f" > /dev/null || fehler "Tippfehler in $f"; done

mkdir -p "$SEITE"; cp -r admin data assets "$SEITE"
sudo systemctl start mysql
mysql -h127.0.0.1 -uroot -proot -e "CREATE DATABASE cms_test CHARACTER SET utf8mb4; CREATE USER 'cms_test'@'%' IDENTIFIED BY 'nur-ein-test'; GRANT ALL ON cms_test.* TO 'cms_test'@'%';" 2> /dev/null
cat > "$ORT/portfolio-config.php" <<'PHP'
<?php return ['db_host' => '127.0.0.1', 'db_name' => 'cms_test', 'db_benutzer' => 'cms_test', 'db_passwort' => 'nur-ein-test', 'einrichtungscode' => 'test-code-123456'];
PHP
php -d log_errors=1 -d error_log="$ORT/php.log" -S 127.0.0.1:8099 -t "$SEITE" > /dev/null 2>&1 &
trap 'kill %1 2> /dev/null || true' EXIT
sleep 2

hol() { curl -s -b "$KEKS" -c "$KEKS" "$@"; }
# Ganze Antwort zuerst lesen, dann suchen (grep -q in der Pipe bricht den Abruf ab und meldet so falsche Fehler)
enthaelt() { local text; text=$(cat); [[ $text == *"$1"* ]]; }
schluessel() { hol "$A/$1" | grep -oP 'name="csrf" content="\K[a-f0-9]+' | sed -n 1p; }
status() { hol -o /dev/null -w '%{http_code} %{redirect_url}' "$@"; }
json() { php -r '$d = json_decode(file_get_contents($argv[1]), true); echo eval("return " . $argv[2] . ";");' "$SEITE/data/projekte.json" "$1"; }

# Ohne Login kommt man nirgends hinein
for s in index.php werk.php kategorien.php; do [[ $(status "$A/$s") == 302*login.php ]] || fehler "$s ist ohne Login offen"; done
[[ $(status "$A/vorschau.php") == 401* ]] || fehler "Vorschau ist ohne Login offen"
[[ $(status -X POST "$A/upload.php") == 401* ]] || fehler "Upload ist ohne Login offen"

# Einrichten: falscher Code wird abgelehnt, richtiger übernimmt die bisherigen Werke
VORHER=$(json 'count($d["projekte"])')
S=$(schluessel einrichten.php); [ -n "$S" ] || fehler "Einrichten-Seite lädt nicht"
einrichten() { status "$A/einrichten.php" --data-urlencode "csrf=$S" -d "code=$1&name=test&passwort=test-passwort-1&passwort2=test-passwort-1"; }
[[ $(einrichten falscher-code-99) == 200* ]] || fehler "Falscher Einrichtungscode"
[[ $(einrichten test-code-123456) == 302*login.php ]] || fehler "Einrichten klappt nicht"
[ "$(json 'count($d["projekte"])')" = "$VORHER" ] || fehler "Bisherige Werke nicht übernommen"
[[ $(status "$A/einrichten.php") == 302*login.php ]] || fehler "Einrichten geht ein zweites Mal"

# Login
S=$(schluessel login.php)
[[ $(status "$A/login.php" -d "csrf=$S&name=test&passwort=falsch") == 200* ]] || fehler "Falsches Passwort"
[[ $(status "$A/login.php" -d "csrf=falsch&name=test&passwort=test-passwort-1") == 403* ]] || fehler "CSRF-Schutz beim Login"
[[ $(status "$A/login.php" -d "csrf=$S&name=test&passwort=test-passwort-1") == 302*index.php ]] || fehler "Login klappt nicht"
hol "$A/index.php" | enthaelt 'data-sortieren' || fehler "Übersicht zeigt keine Werke"

# Hochladen: Bild in zwei Stücken, danach eine getarnte PHP-Datei
S=$(schluessel werk.php)
php -r '$b = imagecreatetruecolor(3000, 1500); for ($i = 0; $i < 4000; $i++) imagesetpixel($b, rand(0, 2999), rand(0, 1499), rand(0, 0xffffff)); imagepng($b, $argv[1]);' "$ORT/bild.png"
senden() { hol -H "X-CSRF: $S" -H 'Content-Type: application/octet-stream' --data-binary "@$1" "$A/upload.php?video=${4:-0}&start=$2&ende=$3"; }
head -c 5000 "$ORT/bild.png" > "$ORT/a"; tail -c +5001 "$ORT/bild.png" > "$ORT/b"
senden "$ORT/a" 0 0 | enthaelt '"ok":true' || fehler "Erstes Stück"
BILD=$(senden "$ORT/b" 5000 1 | php -r 'echo json_decode(stream_get_contents(STDIN), true)["datei"] ?? "";')
[ -f "$SEITE/$BILD" ] && [ -n "$BILD" ] || fehler "Bild-Upload klappt nicht"
[ "$(php -r 'echo getimagesize($argv[1])[0];' "$SEITE/$BILD")" = 2000 ] || fehler "Bild wird nicht verkleinert"
echo '<?php echo 1;' > "$ORT/boese"
senden "$ORT/boese" 0 1 | enthaelt '"fehler"' || fehler "Falsche Datei als Bild angenommen"
senden "$ORT/boese" 0 1 1 | enthaelt '"fehler"' || fehler "Falsche Datei als Video angenommen"
[ -z "$(find "$SEITE/uploads" -name '*.teil')" ] || fehler "Abgelehnte Dateien bleiben liegen"

# Werk anlegen: versteckt nur in der Vorschau, sichtbar auch auf der Webseite, dann löschen
KAT=$(hol "$A/werk.php" | grep -oP 'name="kategorien\[\]" value="\K\d+' | sed -n 1,2p)
werk() { status "$A/werk.php$1" -d "csrf=$S" --data-urlencode 'titel=Grüsse "Test" & <b>Mehr</b>' -d 'jahr=2026' $(for k in $KAT; do echo "-d kategorien[]=$k"; done) -d "bild[]=$BILD" -d "seiten[]=$BILD" -d "seiten[]=assets/img/figuren/zeigend.png" -d 'speichern=1' "${@:2}"; }
# Eine Datenbank von früher: ohne Videotitel, das Video steht noch direkt beim Werk
ALT=uploads/$(printf 'c%.0s' {1..32}).mp4
mysql -h127.0.0.1 -uroot -proot cms_test -e "ALTER TABLE medien DROP COLUMN titel; UPDATE projekte SET video = '$ALT' ORDER BY id LIMIT 1;" 2> /dev/null
hol "$A/vorschau.php" | tr -d '\\' | enthaelt "$ALT" || fehler "Bisheriges Video wird nicht übernommen"
hol "$A/werk.php?id=1" | enthaelt "$ALT" || fehler "Bisheriges Video fehlt im Formular"
ID=$(werk '' | grep -oP 'id=\K\d+') || fehler "Werk anlegen klappt nicht"
[ "$(json 'count($d["projekte"])')" = "$VORHER" ] || fehler "Verstecktes Werk ist öffentlich"
hol "$A/vorschau.php" | enthaelt 'gruesse-test-b-mehr-b' || fehler "Werk fehlt in der Vorschau"
werk "?id=$ID" -d 'sichtbar=1' > /dev/null
[ "$(json '$d["projekte"][0]["slug"] . count($d["projekte"][0]["kategorien"])')" = gruesse-test-b-mehr-b2 ] || fehler "Sichtbares Werk ist nicht zuoberst auf der Webseite"
[ "$(json 'implode(",", $d["projekte"][0]["seiten"])')" = "$BILD,assets/img/figuren/zeigend.png" ] || fehler "Seiten zum Blättern fehlen"
# Mehrere Videos, jedes behält seinen Titel; Falsches dazwischen fällt weg
V1=uploads/$(printf 'a%.0s' {1..32}).mp4; V2=uploads/$(printf 'b%.0s' {1..32}).mp4
werk "?id=$ID" -d 'sichtbar=1' -d "videos[]=$V1" -d 'videotitel[]=Plopp' -d 'videos[]=../boese.mp4' -d 'videotitel[]=Falsch' -d "videos[]=$V2" -d 'videotitel[]=Die Blume' > /dev/null
[ "$(json 'implode(",", array_map(fn($v) => $v["datei"] . $v["titel"], $d["projekte"][0]["videos"]))')" = "${V1}Plopp,${V2}Die Blume" ] || fehler "Mehrere Videos klappen nicht"
hol "$A/werk.php?id=$ID" | enthaelt 'value="Die Blume"' || fehler "Videotitel fehlt im Formular"
[[ $(status "$A/index.php" -d "csrf=$S" $(hol "$A/index.php" | grep -oP 'data-id="\K\d+' | tac | sed 's/^/-d reihenfolge[]=/')) == 204* ]] || fehler "Sortieren klappt nicht"
[ "$(json 'end($d["projekte"])["slug"]')" = gruesse-test-b-mehr-b ] || fehler "Reihenfolge stimmt nicht"
[[ $(status "$A/kategorien.php" -d "csrf=$S&name=Neu") == 302* ]] || fehler "Kategorie anlegen klappt nicht"
json 'implode(",", $d["kategorien"])' | enthaelt 'Neu' || fehler "Neue Kategorie fehlt"
[[ $(status "$A/kategorien.php" -d "csrf=$S&name=Neu") == 302* ]] || fehler "Doppelte Kategorie stürzt ab"
status "$A/werk.php?id=$ID" -d "csrf=$S&loeschen=1" > /dev/null
[ "$(json 'count($d["projekte"])')" = "$VORHER" ] || fehler "Löschen klappt nicht"

# Abmelden, dann Sperre nach zu vielen falschen Versuchen
status "$A/login.php" -d "csrf=$S&abmelden=1" > /dev/null
[[ $(status "$A/index.php") == 302*login.php ]] || fehler "Abmelden klappt nicht"
S=$(schluessel login.php)
for _ in 1 2 3 4 5; do status "$A/login.php" -d "csrf=$S&name=test&passwort=falsch" > /dev/null; done
hol "$A/login.php" -d "csrf=$S&name=test&passwort=test-passwort-1" | enthaelt 'Zu viele Versuche' || fehler "Login-Sperre greift nicht"

if grep -qE 'PHP (Warning|Fatal|Deprecated|Notice)' "$ORT/php.log" 2> /dev/null; then fehler "PHP meldet: $(grep -m1 'PHP ' "$ORT/php.log")"; fi
echo "CMS-Test: alles in Ordnung"
