// ==========================================================================
// Skizzenbuch – Animationen
// ==========================================================================

// ---------- Line Boil ----------
// Alle Elemente mit filter: url(#boil-0) bekommen reihum leicht andere
// Verzerrungen. So "zittern" die Linien wie bei einer gezeichneten Animation.
function lineBoil() {
  const elemente = [...document.querySelectorAll("*")].filter(
    (el) => getComputedStyle(el).filter.includes("boil")
  );
  let bild = 0;
  setInterval(() => {
    bild = (bild + 1) % 3;
    elemente.forEach((el) => (el.style.filter = `url(#boil-${bild})`));
  }, 140);
}

// ---------- Bildfolge laden ----------
// Lädt alle Frames einer Animation (001.png, 002.png, ...) und wartet,
// bis sie bereit sind.
function ladeFrames(ordner, anzahl) {
  const bilder = [];
  for (let i = 1; i <= anzahl; i++) {
    const img = new Image();
    img.src = `${ordner}/${String(i).padStart(3, "0")}.png`;
    bilder.push(img);
  }
  // Warten, bis jedes Bild geladen ist (oder fehlgeschlagen – dann hängt nichts)
  const geladen = (img) => img.complete ? Promise.resolve() : new Promise((fertig) => { img.onload = img.onerror = fertig; });
  return Promise.all(bilder.map(geladen)).then(() => bilder);
}

// ---------- Der Name zeichnet sich selbst ----------
async function schriftzug() {
  const canvas = document.querySelector(".schriftzug__canvas");
  const ctx = canvas.getContext("2d");
  const frames = await ladeFrames("assets/img/marke/schriftzug", 101);

  canvas.width = frames[0].naturalWidth;
  canvas.height = frames[0].naturalHeight;

  const fps = 20;
  return new Promise((fertig) => {
    let start = null;
    function zeichne(zeit) {
      if (start === null) start = zeit;
      const i = Math.min(frames.length - 1, Math.floor(((zeit - start) / 1000) * fps));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frames[i], 0, 0);
      if (i < frames.length - 1) requestAnimationFrame(zeichne);
      else fertig();
    }
    requestAnimationFrame(zeichne);
  });
}

// ---------- Cover ----------
// Beim ersten Besuch: Gummiband springt weg, der Umschlag klappt nach links auf.
// Geht nur auf, wenn man draufklickt (oder Enter / Leertaste drückt).
function coverAufklappen() {
  const html = document.documentElement;
  if (!html.classList.contains("mit-cover")) return Promise.resolve();

  return new Promise((fertig) => {
    const cover = document.querySelector(".cover");
    let offen = false;
    const oeffnen = () => {
      if (offen) return;
      offen = true;
      try { sessionStorage.setItem("cover-gesehen", "1"); } catch (_) {}
      cover.classList.add("geht-auf");
      gsap.timeline({
        onComplete: () => {
          html.classList.remove("mit-cover");
          fertig();
        },
      })
        .to(".cover__hinweis", { opacity: 0, duration: 0.2 })
        .to(".cover__gummi", { x: 60, rotation: 25, opacity: 0, duration: 0.35, ease: "back.in(2)" }, 0)
        .to(".cover__deckel", { rotationY: -165, duration: 1.1, ease: "power2.inOut" }, 0.25)
        .to(cover, { opacity: 0, duration: 0.3 }, "-=0.3");
      // Sicherheitsnetz, falls der Browser Animationen pausiert
      setTimeout(() => { html.classList.remove("mit-cover"); fertig(); }, 2500);
    };
    cover.addEventListener("click", oeffnen);
    addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") oeffnen(); });
  });
}

// ---------- Startseite: Ablauf ----------
async function intro() {
  await coverAufklappen();
  await schriftzug();

  gsap.to(".vorne__untertitel", { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" });
  gsap.to(".scroll-hinweis", { opacity: 1, duration: 0.6, delay: 0.8 });
}

// ---------- Daumenkino ----------
// Der Abschnitt ist höher als der Bildschirm, die Bühne darin bleibt per
// CSS (position: sticky) stehen. Der Scroll-Fortschritt durch den Abschnitt
// bestimmt, welches Frame gezeigt wird – vorwärts wie rückwärts.
function daumenkinos() {
  gsap.registerPlugin(ScrollTrigger);

  document.querySelectorAll(".daumenkino").forEach((kino) => {
    // Scroll-Strecke: Bildschirmhöhe + data-strecke (in Prozent der Bildschirmhöhe)
    kino.style.height = `calc(100vh + ${kino.dataset.strecke}vh)`;
    const canvas = kino.querySelector(".daumenkino__canvas");
    const ctx = canvas.getContext("2d");
    const notizen = kino.querySelectorAll(".daumenkino__notiz");
    const anzahl = Number(kino.dataset.anzahl);
    let frames = null;
    let fortschritt = 0;

    function zeichne() {
      // Notizen ein- und ausblenden
      notizen.forEach((n) => {
        const sichtbar = fortschritt >= Number(n.dataset.von) && fortschritt < Number(n.dataset.bis);
        n.classList.toggle("ist-sichtbar", sichtbar);
      });
      if (!frames) return;
      const i = Math.round(fortschritt * (anzahl - 1));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frames[i], 0, 0);
    }

    // Frames erst laden, wenn das Daumenkino in die Nähe kommt
    ScrollTrigger.create({
      trigger: kino,
      start: "top bottom+=100%",
      once: true,
      onEnter: async () => {
        frames = await ladeFrames(kino.dataset.frames, anzahl);
        canvas.width = frames[0].naturalWidth;
        canvas.height = frames[0].naturalHeight;
        zeichne();
      },
    });

    ScrollTrigger.create({
      trigger: kino,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (st) => {
        fortschritt = st.progress;
        zeichne();
      },
    });
  });
}

// ---------- Projektdaten ----------
// Alle Projekte stehen in data/projekte.json (später vom CMS gepflegt).
let projektCache = null;
function ladeProjekte() {
  projektCache ??= fetch("data/projekte.json").then((r) => r.json());
  return projektCache;
}

// Text sicher ins HTML einsetzen (keine Sonderzeichen-Überraschungen)
function sicher(text = "") {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Kleine Zufallsschräglage, aber für jedes Projekt immer gleich
function schraeglage(slug, max = 3) {
  let h = 0;
  for (const z of slug) h = (h * 31 + z.charCodeAt(0)) % 1000;
  return ((h / 1000) * 2 - 1) * max;
}

// Klebestreifen: jedes Bild hat mindestens zwei, an wechselnden Stellen.
// ol = oben links, or = oben rechts, ul = unten links, ur = unten rechts (immer an den Ecken)
const KLEBE_MUSTER = [
  ["ol", "ur"], ["or", "ul"], ["ol", "or"], ["ul", "ur"],
  ["ol", "or", "ur"], ["ol", "ul", "ur"], ["or", "ul", "ur"], ["ol", "or", "ul"],
];
function klebebaender(schluessel) {
  let h = 0;
  for (const z of String(schluessel)) h = (h * 31 + z.charCodeAt(0)) % 997;
  return KLEBE_MUSTER[h % KLEBE_MUSTER.length]
    .map((stelle, n) => `<img class="klebeband klebeband--${stelle}" src="assets/img/deko/klebeband-${((h + n) % 3) + 1}.png" alt="">`)
    .join("");
}

// Ein eingeklebter Zettel mit Bild, Klebestreifen, Titel und Notiz.
// unordentlich: stärker schräg und etwas verschoben (für die Collage auf der Startseite)
function zettel(p, i, unordentlich = false) {
  const li = document.createElement("li");
  li.className = "zettel";
  li.dataset.kategorie = p.kategorie;
  li.style.setProperty("--r", `${schraeglage(p.slug, unordentlich ? 7 : 3)}deg`);
  if (unordentlich) {
    li.style.setProperty("--dx", `${schraeglage(p.slug + "x", 30)}px`);
    li.style.setProperty("--dy", `${schraeglage(p.slug + "y", 24)}px`);
  }
  li.innerHTML = `
    <a href="projekt.html?p=${encodeURIComponent(p.slug)}">
      <span class="eingeklebt zettel__bild">
        ${klebebaender(p.slug)}
        <img src="${p.bild}" alt="" loading="lazy">
      </span>
      <span class="zettel__titel">${sicher(p.titel)}</span>
      <span class="zettel__notiz">${sicher(p.notiz)} · ${p.jahr}</span>
    </a>`;
  return li;
}

// ---------- Startseite: die neusten Arbeiten als Collage ----------
// Die ersten Projekte in data/projekte.json sind die neusten.
async function neusteArbeiten(anzahl = 3) {
  const collage = document.querySelector(".collage");
  const projekte = (await ladeProjekte()).slice(0, anzahl);
  projekte.forEach((p, i) => collage.append(zettel(p, i, true)));
}

// ---------- Projekte-Seite: eingeklebte Karten + Filter ----------
async function projektListe() {
  const liste = document.querySelector(".zeug__liste");
  const reiter = document.querySelector(".filter-reiter");
  const leer = document.querySelector(".zeug__leer");
  const projekte = await ladeProjekte();

  projekte.forEach((p, i) => liste.append(zettel(p, i)));

  // Filter-Knöpfe: immer alle Kategorien, in dieser Reihenfolge (leere zeigen den Leer-Hinweis)
  const kategorien = ["Alles", "Animation", "Illustration", "Grafik", "Web"];
  kategorien.forEach((k) => {
    const anzahl = k === "Alles" ? projekte.length : projekte.filter((p) => p.kategorie === k).length;
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = "filter-reiter__knopf";
    knopf.dataset.kategorie = k;
    knopf.setAttribute("aria-pressed", k === "Alles");
    knopf.innerHTML = `${k} <span class="filter-reiter__anzahl">${anzahl}</span>`;
    reiter.append(knopf);
  });

  // Gewählte Kategorie auch in der Adresse merken (?kategorie=Animation)
  const start = new URLSearchParams(location.search).get("kategorie");
  if (start && kategorien.includes(start)) filtern(start, false);

  reiter.addEventListener("click", (e) => {
    const knopf = e.target.closest("button");
    if (knopf) filtern(knopf.dataset.kategorie, true);
  });

  function filtern(kategorie, animiert) {
    reiter.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kategorie === kategorie));
    const url = new URL(location);
    kategorie === "Alles" ? url.searchParams.delete("kategorie") : url.searchParams.set("kategorie", kategorie);
    history.replaceState(null, "", url);

    const zettel = [...liste.children];
    const zustand = animiert ? Flip.getState(zettel) : null;
    zettel.forEach((z) => (z.hidden = kategorie !== "Alles" && z.dataset.kategorie !== kategorie));
    leer.hidden = zettel.some((z) => !z.hidden);

    // Flip: Karten rutschen an ihren neuen Platz, neue ploppen rein, alte schrumpfen weg
    if (zustand) {
      Flip.from(zustand, {
        duration: 0.6,
        ease: "power3.inOut",
        stagger: 0.03,
        absolute: true,
        onEnter: (el) => gsap.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2)" }),
        onLeave: (el) => gsap.to(el, { opacity: 0, scale: 0.6, duration: 0.3 }),
      });
    }
  }
}

// ---------- Projekt-Detailseite ----------
async function projektDetail() {
  const projekte = await ladeProjekte();
  const slug = new URLSearchParams(location.search).get("p");
  const index = projekte.findIndex((p) => p.slug === slug);
  const seite = document.querySelector(".projekt");

  if (index < 0) {
    seite.querySelector(".projekt__titel").textContent = "Seite rausgerissen";
    seite.querySelector(".projekt__text").innerHTML = '<p>Dieses Projekt ist nicht mehr im Heft. Oder war nie drin. <a href="projekte.html">Zu allen Werken</a></p>';
    seite.querySelector(".projekt__hauptbild").hidden = true;
    seite.querySelector(".naechstes").hidden = true;
    return;
  }

  const p = projekte[index];
  document.title = `${p.titel} – Leo Pfyl`;
  seite.querySelector(".projekt__titel").textContent = p.titel;
  seite.querySelector(".projekt__notiz").textContent = p.notiz;

  // Infos: nur anzeigen, was vorhanden ist
  const infos = { Jahr: p.jahr, Kategorie: p.kategorie, Tools: p.tools, "Für": p.auftraggeber };
  seite.querySelector(".projekt__infos").innerHTML = Object.entries(infos)
    .filter(([, wert]) => wert)
    .map(([name, wert]) => `<div><dt>${name}</dt><dd>${sicher(String(wert))}</dd></div>`)
    .join("");

  // Hauptbild oder Video
  const haupt = seite.querySelector(".projekt__hauptbild");
  haupt.insertAdjacentHTML(
    "beforeend",
    p.video
      ? `<video src="${p.video}" poster="${p.bild}" controls loop muted playsinline></video>`
      : `<img src="${p.bild}" alt="${sicher(p.titel)}">`
  );

  seite.querySelector(".projekt__text").innerHTML = (p.beschreibung || "")
    .split("\n")
    .filter(Boolean)
    .map((absatz) => `<p>${sicher(absatz)}</p>`)
    .join("");

  const galerie = (bilder) =>
    bilder
      .map((src, i) => `
        <figure class="eingeklebt" style="--r: ${i % 2 ? 2 : -2}deg">
          ${klebebaender(src)}
          <img src="${src}" alt="" loading="lazy">
        </figure>`)
      .join("");

  seite.querySelector(".projekt > .projekt__galerie").innerHTML = galerie(p.bilder || []);
  if (p.skizzen?.length) {
    const skizzen = seite.querySelector(".projekt__skizzen");
    skizzen.hidden = false;
    skizzen.querySelector(".projekt__galerie").innerHTML = galerie(p.skizzen);
  }

  const naechstes = projekte[(index + 1) % projekte.length];
  const link = seite.querySelector(".naechstes");
  link.href = `projekt.html?p=${encodeURIComponent(naechstes.slug)}`;
  link.querySelector(".naechstes__titel").textContent = naechstes.titel;
}

// ---------- Winkende Figur ----------
// Tauscht im <img> die 6 Hallo-Frames durch. Das erste Frame ist sofort
// sichtbar (steht im HTML), die anderen werden im Hintergrund vorgeladen.
function winkFigur(img) {
  const ordner = "assets/img/figuren/hallo";
  const quellen = [1, 2, 3, 4, 5, 6].map((n) => `${ordner}/${String(n).padStart(3, "0")}.png`);
  quellen.forEach((src) => (new Image().src = src));

  let timer = null;
  let i = 0;
  const figur = {
    start() {
      if (timer) return;
      timer = setInterval(() => (img.src = quellen[(i = (i + 1) % quellen.length)]), 1000 / 13);   // 13 fps wie in Procreate
    },
    stopp() {
      clearInterval(timer);
      timer = null;
      i = 0;
      img.src = quellen[0];
    },
    // ein paar Mal winken und wieder aufhören
    winken(dauer = 2000) {
      figur.start();
      setTimeout(figur.stopp, dauer);
    },
  };
  return figur;
}

function ichFigur() {
  // winkt die ganze Zeit
  winkFigur(document.querySelector(".ich__figur")).start();
}

// ---------- Kritzeleien ----------
// Im HTML reicht <i data-k="stern" style="--x: ..; --y: ..; --w: ..; --r: .."></i>.
// Hier kommen Bild, Seitenverhältnis und Farbe dazu. data-farbe="schwarz" macht sie schwarz,
// die Klasse "am-rand" setzt sie links neben den roten Randstrich.
const KRITZEL_FORMAT = {
  "doodle-auge": "260 / 168", "doodle-baum": "175 / 260", "doodle-blitz": "130 / 260", "doodle-blume": "260 / 227",
  "doodle-brille": "260 / 133", "doodle-dreieck": "260 / 211", "doodle-fernseher": "260 / 253", "doodle-flasche": "142 / 260",
  "doodle-kirschen": "260 / 232", "doodle-krone": "260 / 173", "doodle-rakete": "118 / 260", "doodle-skateboard": "260 / 241",
  "doodle-stern": "242 / 260", "pfeil-block": "494 / 520", "pfeil-dick": "407 / 520", "pfeil-einfach": "360 / 520",
  "pfeil-feder": "446 / 520", "pfeil-kringel-1": "511 / 520", "pfeil-kringel-2": "411 / 520",
  "kreis-kurz": "520 / 222", "kreis-lang": "520 / 196",
};
function kritzelVorbereiten() {
  const skript = document.querySelector('script[src*="main.js"]');
  const basis = skript.src.replace(/js\/main\.js.*$/, "");
  document.querySelectorAll("[data-k]").forEach((el) => {
    const k = el.dataset.k;
    const datei = /^(pfeil|kreis)/.test(k) ? k : "doodle-" + k;
    const bild = `url("${basis}assets/img/deko/${datei}.png")`;
    el.classList.add("randkritzel");
    if (el.dataset.farbe === "schwarz") el.classList.add("randkritzel--schwarz");
    el.style.webkitMaskImage = bild;
    el.style.maskImage = bild;
    el.style.setProperty("--format", KRITZEL_FORMAT[datei]);
    el.setAttribute("aria-hidden", "true");
  });
}

// ---------- Tusche-Spur am Mauszeiger ----------
// Der Mauszeiger zieht eine Tuschelinie hinter sich her, die langsam verblasst.
// Langsam bewegen = dicker Strich, schnell = dünn, wie bei einem Pinselstift.
function tuscheSpur() {
  // nur mit echter Maus, nicht auf Touch-Geräten
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "tusche";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");

  const LEBENSDAUER = 700;   // ms, bis ein Stück der Linie verschwunden ist
  let punkte = [];
  let laeuft = false;

  function groesse() {
    const dpr = devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  groesse();
  addEventListener("resize", groesse);

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const letzter = punkte[punkte.length - 1];
    const jetzt = performance.now();
    const tempo = letzter ? Math.hypot(e.clientX - letzter.x, e.clientY - letzter.y) / Math.max(1, jetzt - letzter.t) : 0;
    punkte.push({ x: e.clientX, y: e.clientY, t: jetzt, breite: Math.max(0.8, 3.2 - tempo * 1.2) });
    if (!laeuft) {
      laeuft = true;
      requestAnimationFrame(zeichnen);
    }
  }, { passive: true });

  // Verlässt die Maus das Fenster, soll die Linie nicht quer zum Wiedereinstieg springen
  document.documentElement.addEventListener("mouseleave", () => punkte.push(null));

  function zeichnen() {
    const jetzt = performance.now();
    punkte = punkte.filter((p) => p === null || jetzt - p.t < LEBENSDAUER);
    while (punkte[0] === null) punkte.shift();   // Lücken am Anfang braucht es nicht mehr
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.lineCap = "round";
    for (let i = 1; i < punkte.length; i++) {
      const a = punkte[i - 1], b = punkte[i];
      if (!a || !b) continue;
      const alter = (jetzt - b.t) / LEBENSDAUER;
      ctx.strokeStyle = `rgba(26, 26, 26, ${0.55 * (1 - alter)})`;
      ctx.lineWidth = b.breite * (1 - alter * 0.6);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    if (punkte.some(Boolean)) requestAnimationFrame(zeichnen);
    else {
      punkte = [];
      laeuft = false;
    }
  }
}

// ---------- Kritzeleien zeichnen sich selbst ----------
// Unterstreichungen der Notizen und Randkritzel werden gezeichnet,
// sobald sie ins Bild kommen.
function kritzeln() {
  // Bewusst über die Position im Fenster und nicht mit IntersectionObserver:
  // die Randkritzel sind per clip-path unsichtbar und würden sonst nie "gesehen".
  const offen = new Set(document.querySelectorAll(".notiz, .randkritzel"));
  function pruefen() {
    offen.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.85 && r.bottom > 0) {
        el.classList.add("ist-gezeichnet");
        offen.delete(el);
      }
    });
    if (!offen.size) removeEventListener("scroll", pruefen);
  }
  addEventListener("scroll", pruefen, { passive: true });
  pruefen();
}

// ---------- Bilder werden hingeklebt ----------
// Beim Scrollen fallen Bilder leicht schräg aufs Papier, dann klatscht das Klebeband drauf.
function hinkleben() {
  gsap.registerPlugin(ScrollTrigger);
  document.querySelectorAll(".foto, .zettel, .eingeklebt:not(.zettel__bild)").forEach((el) => {
    const band = el.querySelectorAll(".klebeband");
    gsap.timeline({ scrollTrigger: { trigger: el, start: "top 88%", once: true } })
      .from(el, { y: -50, rotation: 9, scale: 1.08, opacity: 0, duration: 0.6, ease: "back.out(1.4)" })
      // Klebestreifen nacheinander: nur Deckkraft und Höhe animieren, damit gespiegelte Streifen nicht kippen
      .from(band, { y: -12, opacity: 0, duration: 0.2, stagger: 0.12, ease: "power4.in" }, "-=0.1");
  });
}

// ---------- Fehlerseite: Animation in Endlosschleife ----------
async function fehlerKino() {
  const canvas = document.querySelector(".fehlerseite__kino");
  const ctx = canvas.getContext("2d");
  const frames = await ladeFrames(canvas.dataset.frames, Number(canvas.dataset.anzahl));
  canvas.width = frames[0].naturalWidth;
  canvas.height = frames[0].naturalHeight;
  let i = 0;
  setInterval(() => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frames[i], 0, 0);
    i = (i + 1) % frames.length;
  }, 1000 / Number(canvas.dataset.fps));
}

// ---------- Umblättern zwischen den Seiten ----------
// Klick auf eine Lasche weiter hinten: die Seite biegt sich und klappt am Buchrücken (links) weg.
// Klick auf eine Lasche weiter vorne: die neue Seite klappt gebogen von links wieder aufs Heft.
// Damit es flüssig läuft, wird nur der sichtbare Ausschnitt bewegt: er wird in schmale Streifen
// zerlegt, die aneinanderhängen wie Glieder. Jeder Streifen knickt ein bisschen mehr ab,
// so sieht das Blatt gebogen aus. Die Richtung merkt sich sessionStorage für die nächste Seite.
function blaettern() {
  const html = document.documentElement;
  const seite = document.querySelector(".seite");
  const laschen = [...document.querySelectorAll(".lasche")];
  if (!seite || !laschen.length) return;

  const DAUER = 700;
  const STREIFEN = 6;

  // leeres Blatt unter der Seite, damit beim Umblättern Papier statt Tisch zu sehen ist
  function blattDarunter() {
    const blatt = document.createElement("div");
    blatt.className = "blatt-unten";
    const stil = getComputedStyle(seite);
    blatt.style.backgroundColor = stil.backgroundColor;
    blatt.style.backgroundImage = stil.backgroundImage;
    blatt.style.backgroundSize = stil.backgroundSize;
    document.body.prepend(blatt);
    return blatt;
  }

  // den sichtbaren Teil der Seite als Kette von Streifen nachbauen
  function streifenBauen() {
    const r = seite.getBoundingClientRect();
    const breite = r.width / STREIFEN;
    const papier = getComputedStyle(seite);
    const buehne = document.createElement("div");
    buehne.className = "blaetter-buehne";
    buehne.style.left = `${r.left}px`;
    buehne.style.width = `${r.width}px`;
    const glieder = [];
    let eltern = buehne;
    for (let k = 0; k < STREIFEN; k++) {
      const glied = document.createElement("div");
      glied.className = "blaetter-glied";
      glied.style.left = k === 0 ? "0" : `${breite}px`;
      glied.style.width = `${breite}px`;
      const ausschnitt = document.createElement("div");
      ausschnitt.className = "blaetter-ausschnitt";
      const kopie = seite.cloneNode(true);
      kopie.classList.add("blaetter-kopie");
      kopie.style.left = `${-k * breite}px`;
      kopie.style.width = `${r.width}px`;
      // gezeichnete Canvas (Schriftzug, Daumenkino) mitnehmen
      const alt = seite.querySelectorAll("canvas");
      kopie.querySelectorAll("canvas").forEach((c, i) => {
        if (!alt[i] || !alt[i].width) return;
        c.width = alt[i].width;
        c.height = alt[i].height;
        c.getContext("2d").drawImage(alt[i], 0, 0);
      });
      const schatten = document.createElement("div");
      schatten.className = "blaetter-schatten";
      ausschnitt.append(kopie, schatten);
      // Rückseite: leeres Papier, sichtbar sobald der Streifen über 90° kippt
      const rueck = document.createElement("div");
      rueck.className = "blaetter-rueckseite";
      rueck.style.backgroundColor = papier.backgroundColor;
      rueck.style.backgroundImage = papier.backgroundImage;
      rueck.style.backgroundSize = papier.backgroundSize;
      rueck.style.backgroundPosition = `${-k * breite}px 0`;
      glied.append(ausschnitt, rueck);
      eltern.append(glied);
      glieder.push({ glied, ausschnitt, schatten });
      eltern = glied;
    }
    document.body.append(buehne);
    glieder.forEach((g) => (g.ausschnitt.scrollTop = scrollY));   // gleicher Ausschnitt wie auf dem Bildschirm
    return { buehne, glieder };
  }

  // Ablauf von flach (0) bis ganz umgeblättert (1); rückwärts für "zurück"
  function umblaettern(rueckwaerts) {
    const { buehne, glieder } = streifenBauen();
    seite.style.visibility = "hidden";
    const zeit = { duration: DAUER, easing: "cubic-bezier(.5, .1, .6, .9)", fill: "forwards", direction: rueckwaerts ? "reverse" : "normal" };
    const animationen = glieder.map(({ glied, schatten }, k) => {
      // das erste Glied dreht am Buchrücken, die weiteren knicken zusätzlich ab = Biegung
      // der Buchrücken ist am linken Bildschirmrand: ab 90° ist das Blatt aus dem Bild
      const winkel = k === 0 ? [0, -38, -96] : [0, -7, -9];
      schatten.animate([{ opacity: 0 }, { opacity: 0.15 + k * 0.06 }, { opacity: 0 }], zeit);
      return glied.animate(
        [{ transform: `rotateY(${winkel[0]}deg)` }, { transform: `rotateY(${winkel[1]}deg)`, offset: 0.5 }, { transform: `rotateY(${winkel[2]}deg)` }],
        zeit
      );
    });
    return { buehne, fertig: animationen[0].finished };
  }

  function aufraeumen() {
    document.querySelectorAll(".blaetter-buehne, .blatt-unten").forEach((el) => el.remove());
    seite.style.visibility = "";
    html.classList.remove("blaettern-zurueck");
  }

  // Ankunft nach "zurück": die Seite klappt herein
  if (html.classList.contains("blaettern-zurueck")) {
    blattDarunter();
    const { fertig } = umblaettern(true);
    html.classList.remove("blaettern-zurueck");
    fertig.then(aufraeumen);
    setTimeout(aufraeumen, DAUER + 600);   // Sicherheitsnetz
  }

  const aktiv = laschen.findIndex((l) => l.classList.contains("ist-aktiv"));
  laschen.forEach((lasche, i) => {
    lasche.addEventListener("click", (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // neuer Tab usw.: normal
      if (i === aktiv) return;                                                        // gleiche Seite: normal
      e.preventDefault();
      const vor = aktiv === -1 || i > aktiv;
      try { sessionStorage.setItem("blaettern", vor ? "vor" : "zurueck"); } catch (_) {}
      const ziel = lasche.href;
      const weiter = () => (location.href = ziel);
      if (!vor) return weiter();            // die neue Seite klappt selbst herein

      blattDarunter();
      umblaettern(false).fertig.then(weiter);
      setTimeout(weiter, DAUER + 500);      // Sicherheitsnetz, falls der Browser Animationen pausiert
    });
  });

  // Zurück-Knopf des Browsers holt die Seite aus dem Speicher: dann wieder aufgeschlagen zeigen
  addEventListener("pageshow", (e) => { if (e.persisted) aufraeumen(); });
}

// ---------- Start ----------
// Die Blätter unter der aufgeschlagenen Seite (rechts beim Register)
function seitenStapel() {
  const register = document.querySelector(".register");
  if (!register) return;
  for (let k = 1; k <= 5; k++) {
    const blatt = document.createElement("span");
    blatt.className = "blatt";
    blatt.style.setProperty("--k", k);
    register.prepend(blatt);
  }
}

blaettern();
seitenStapel();
kritzelVorbereiten();
lineBoil();
kritzeln();
tuscheSpur();
if (document.querySelector(".fehlerseite__kino")) fehlerKino();

// Jede Seite startet nur, was es auf ihr gibt
if (window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  addEventListener("load", () => ScrollTrigger.refresh());   // Bilder geladen: Positionen neu berechnen
}
if (document.querySelector(".daumenkino")) daumenkinos();
if (document.querySelector(".schriftzug")) intro();
if (document.querySelector(".ich__figur")) {
  ichFigur();
  hinkleben();
}
if (document.querySelector(".collage")) {
  // erst wenn die Collage steht: hinkleben und Scroll-Positionen neu berechnen
  neusteArbeiten().then(() => {
    hinkleben();
    ScrollTrigger.refresh();
  });
}
if (document.querySelector(".zeug__liste")) {
  gsap.registerPlugin(Flip);
  projektListe().then(hinkleben);
}
if (document.querySelector(".projekt")) projektDetail().then(hinkleben);
