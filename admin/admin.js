"use strict";
const csrf = document.querySelector('meta[name="csrf"]').content;

// ---------- Sortieren durch Ziehen (Listen und Bilder) ----------
function ziehbar(liste, fertig) {
  let gezogen = null, vorher = "";
  const stand = () => [...liste.children].map((li) => li.dataset.id ?? li.querySelector("input")?.value).join();
  liste.addEventListener("dragstart", (e) => {
    const li = e.target.closest?.("li");
    if (!li || li.getAttribute("draggable") !== "true") return;
    gezogen = li;
    vorher = stand();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "");
    li.classList.add("wird-gezogen");
  });
  liste.addEventListener("dragover", (e) => {
    if (!gezogen) return;
    e.preventDefault();
    const ziel = e.target.closest("li");
    if (!ziel || ziel === gezogen || ziel.parentElement !== liste) return;
    // nach unten/rechts gezogen: hinter das Ziel, sonst davor
    const danach = gezogen.compareDocumentPosition(ziel) & Node.DOCUMENT_POSITION_FOLLOWING;
    danach ? ziel.after(gezogen) : ziel.before(gezogen);
  });
  liste.addEventListener("drop", (e) => gezogen && e.preventDefault());
  liste.addEventListener("dragend", () => {
    if (!gezogen) return;
    gezogen.classList.remove("wird-gezogen");
    gezogen = null;
    if (stand() !== vorher) fertig();
  });
}

const sortierListe = document.querySelector("[data-sortieren]");
if (sortierListe) {
  const status = document.getElementById("sortier-status");
  let warteschlange = Promise.resolve();   // nacheinander, damit die letzte Reihenfolge gewinnt
  const speichern = () => {
    const daten = new FormData();
    daten.append("csrf", csrf);
    sortierListe.querySelectorAll("li").forEach((li) => daten.append("reihenfolge[]", li.dataset.id));
    status.textContent = "Speichert …";
    warteschlange = warteschlange
      .then(() => fetch(location.pathname, { method: "POST", body: daten, redirect: "manual" }))
      .then((r) => { status.textContent = r.status === 204 ? "Reihenfolge gespeichert." : "Das hat nicht geklappt. Bitte Seite neu laden."; })
      .catch(() => { status.textContent = "Keine Verbindung. Die Reihenfolge ist nicht gespeichert."; });
  };
  ziehbar(sortierListe, speichern);
  sortierListe.addEventListener("click", (e) => {
    const knopf = e.target.closest("[data-schieben]");
    if (!knopf) return;
    const li = knopf.closest("li");
    const hoch = knopf.dataset.schieben === "-1";
    const nachbar = hoch ? li.previousElementSibling : li.nextElementSibling;
    if (!nachbar) return;
    hoch ? nachbar.before(li) : nachbar.after(li);
    knopf.focus();
    speichern();
  });
  // Text in Eingabefeldern markieren soll keine Zeile verschieben
  sortierListe.addEventListener("focusin", (e) => e.target.matches("input") && (e.target.closest("li").draggable = false));
  sortierListe.addEventListener("focusout", (e) => e.target.matches("input") && (e.target.closest("li").draggable = true));
}

// ---------- Hochladen ----------
const STUECK = 2 * 1024 * 1024;
let laufend = 0, geaendert = false;
let uploadKette = Promise.resolve();   // eine Datei nach der anderen

async function hochladen(datei, video, fortschritt) {
  for (let start = 0; start < datei.size; start += STUECK) {
    const ende = start + STUECK >= datei.size;
    const antwort = await fetch(`upload.php?start=${start}&video=${video ? 1 : 0}&ende=${ende ? 1 : 0}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "X-CSRF": csrf },
      body: datei.slice(start, start + STUECK),
    });
    const daten = await antwort.json().catch(() => ({ fehler: "Der Server hat nicht richtig geantwortet." }));
    if (!antwort.ok) throw new Error(daten.fehler);
    fortschritt(Math.min(1, (start + STUECK) / datei.size));
    if (daten.datei) return daten.datei;
  }
  throw new Error("Die Datei ist leer.");
}

document.querySelectorAll(".upload").forEach((feld) => {
  const { name } = feld.dataset;
  const mehrere = feld.dataset.mehrere === "1", video = feld.dataset.video === "1";
  const liste = feld.querySelector(".upload__liste"), eingabe = feld.querySelector('input[type="file"]');
  const ablage = feld.querySelector(".ablage"), fehler = feld.querySelector(".fehler");
  const typen = eingabe.accept.split(",");

  function aufnehmen(dateien) {
    fehler.hidden = true;
    // mehrere aufs Mal: nach Dateiname sortieren, Seite 2 kommt vor Seite 10
    dateien = mehrere ? [...dateien].sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true })) : [...dateien].slice(0, 1);
    dateien.forEach((datei) => {
      if (!typen.includes(datei.type)) return melden(`${datei.name}: ${video ? "Bitte ein MP4 nehmen." : "Bitte ein JPG, PNG oder WebP nehmen."}`);
      const li = document.createElement("li");
      const balken = document.createElement("progress");
      balken.max = 1;
      balken.value = 0;
      li.append(balken);
      liste.append(li);
      laufend++;
      uploadKette = uploadKette.then(async () => {
        try {
          const pfad = await hochladen(datei, video, (f) => (balken.value = f));
          if (!mehrere) [...liste.children].forEach((alt) => alt !== li && alt.remove());
          li.replaceChildren(...eintrag(pfad));
          li.draggable = mehrere;
          geaendert = true;
        } catch (e) {
          li.remove();
          melden(`${datei.name}: ${e.message}`);
        } finally {
          laufend--;
        }
      });
    });
  }
  function eintrag(pfad) {
    const bild = document.createElement(video ? "video" : "img");
    bild.src = `../${pfad}`;
    if (video) { bild.muted = true; bild.controls = true; } else { bild.alt = ""; bild.draggable = false; }
    const versteckt = Object.assign(document.createElement("input"), { type: "hidden", name: `${name}[]`, value: pfad });
    const weg = Object.assign(document.createElement("button"), { type: "button", className: "weg", textContent: "×" });
    weg.setAttribute("aria-label", "Entfernen");
    if (!video) return [bild, versteckt, weg];
    const titel = Object.assign(document.createElement("input"), { className: "videotitel", name: "videotitel[]", maxLength: 80, placeholder: "Titel (freiwillig)" });
    titel.setAttribute("aria-label", "Titel des Videos");
    return [bild, versteckt, titel, weg];
  }
  function melden(text) {
    fehler.textContent = text;
    fehler.hidden = false;
  }

  eingabe.addEventListener("change", () => { aufnehmen(eingabe.files); eingabe.value = ""; });
  ["dragenter", "dragover"].forEach((t) => ablage.addEventListener(t, (e) => { e.preventDefault(); ablage.classList.add("ist-drueber"); }));
  ["dragleave", "drop"].forEach((t) => ablage.addEventListener(t, () => ablage.classList.remove("ist-drueber")));
  ablage.addEventListener("drop", (e) => { e.preventDefault(); aufnehmen(e.dataTransfer.files); });
  liste.addEventListener("click", (e) => {
    const weg = e.target.closest(".weg");
    if (weg) { weg.closest("li").remove(); geaendert = true; }
  });
  if (mehrere) ziehbar(liste, () => (geaendert = true));
  // Text im Titel markieren soll das Video nicht verschieben
  liste.addEventListener("focusin", (e) => e.target.matches(".videotitel") && (e.target.closest("li").draggable = false));
  liste.addEventListener("focusout", (e) => e.target.matches(".videotitel") && (e.target.closest("li").draggable = true));
});

// ---------- Formular ----------
const werk = document.querySelector("[data-werk]");
if (werk) {
  // Datei neben das Feld fallen lassen soll nicht die Seite verlassen
  ["dragover", "drop"].forEach((t) => addEventListener(t, (e) => e.preventDefault()));
  werk.addEventListener("input", (e) => e.target.type !== "file" && (geaendert = true));
  werk.addEventListener("submit", (e) => {
    if (laufend) {
      e.preventDefault();
      alert("Es wird noch etwas hochgeladen. Bitte warte kurz.");
      return;
    }
    geaendert = false;
  });
  addEventListener("beforeunload", (e) => (geaendert || laufend) && e.preventDefault());
}
document.querySelectorAll("[data-bestaetigen]").forEach((f) =>
  f.addEventListener("submit", (e) => { if (!confirm(f.dataset.bestaetigen)) e.preventDefault(); else geaendert = false; })
);
