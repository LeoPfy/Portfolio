// ==========================================================================
// Comicheft – Animationen und Inhalte
// ==========================================================================

// ---------- Hilfsfunktionen ----------

// Lädt alle Frames einer Animation (001.png, 002.png, ...) und wartet,
// bis sie bereit sind (oder fehlgeschlagen – dann hängt nichts).
function ladeFrames(ordner, anzahl) {
  const bilder = [];
  for (let i = 1; i <= anzahl; i++) {
    const img = new Image();
    img.src = `${ordner}/${String(i).padStart(3, "0")}.png`;
    bilder.push(img);
  }
  const geladen = (img) => img.complete ? Promise.resolve() : new Promise((fertig) => { img.onload = img.onerror = fertig; });
  return Promise.all(bilder.map(geladen)).then(() => bilder);
}

// Alle Projekte stehen in data/projekte.json (später vom CMS gepflegt)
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

// ---------- Cover ----------
// Beim ersten Besuch: Das Comicheft klappt auf. Auf Klick sofort,
// sonst nach einem kurzen Moment von selbst.
function coverAufklappen() {
  const html = document.documentElement;
  if (!html.classList.contains("mit-cover")) return Promise.resolve();

  return new Promise((fertig) => {
    const cover = document.querySelector(".cover");
    let offen = false;
    const zu = () => { html.classList.remove("mit-cover"); fertig(); };
    const oeffnen = () => {
      if (offen) return;
      offen = true;
      try { sessionStorage.setItem("cover-gesehen", "1"); } catch (_) {}
      gsap.timeline({ onComplete: zu })
        .to(".cover__hinweis", { opacity: 0, duration: 0.15 })
        .to(".cover__deckel", { rotationY: -165, duration: 1, ease: "power2.inOut" }, 0.1)
        .to(cover, { opacity: 0, duration: 0.25 }, "-=0.25");
      setTimeout(zu, 2200);   // Sicherheitsnetz, falls der Browser Animationen pausiert
    };
    cover.addEventListener("click", oeffnen);
    addEventListener("keydown", oeffnen, { once: true });
    setTimeout(oeffnen, 1800);
  });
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

async function intro() {
  await coverAufklappen();
  await schriftzug();
  gsap.to(".splash__untertitel", { opacity: 1, duration: 0.5, ease: "power2.out" });
}

// ---------- Projekt-Panels ----------
// Grössen wiederholen sich in diesem Muster, so entsteht eine Comic-Seite
const PANEL_MUSTER = ["ist-gross", "ist-hoch", "", "", "ist-breit", ""];
const SOUNDWOERTER = ["ZACK!", "POW!", "WUSCH!", "BAM!", "KAWUMM!", "PENG!", "BOING!", "WOW!"];

function heftPanel(p, i) {
  const li = document.createElement("li");
  li.className = `heft-panel ${PANEL_MUSTER[i % PANEL_MUSTER.length]}`;
  li.dataset.kategorie = p.kategorie;
  li.innerHTML = `
    <a href="projekt.html?p=${encodeURIComponent(p.slug)}" data-sfx="${SOUNDWOERTER[i % SOUNDWOERTER.length]}">
      <span class="panel">
        <img class="heft-panel__bild" src="${p.bild}" alt="" loading="lazy">
        <span class="kasten">${sicher(p.titel)}</span>
        <span class="heft-panel__notiz">${sicher(p.notiz)} · ${p.jahr}</span>
      </span>
    </a>`;
  return li;
}

// Startseite: die Lieblinge (alle mit "leine": true)
async function highlights() {
  const liste = document.querySelector(".highlights");
  const projekte = (await ladeProjekte()).filter((p) => p.leine);
  projekte.forEach((p, i) => liste.append(heftPanel(p, i)));
}

// ---------- Projekte-Seite: alle Panels + Filter ----------
async function projektListe() {
  const liste = document.querySelector(".zeug__liste");
  const reiter = document.querySelector(".filter-reiter");
  const leer = document.querySelector(".zeug__leer");
  const projekte = await ladeProjekte();

  projekte.forEach((p, i) => liste.append(heftPanel(p, i)));

  // Filter-Knöpfe aus den vorhandenen Kategorien
  const kategorien = ["Alles", ...new Set(projekte.map((p) => p.kategorie))];
  kategorien.forEach((k) => {
    const anzahl = k === "Alles" ? projekte.length : projekte.filter((p) => p.kategorie === k).length;
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = "filter-reiter__knopf";
    knopf.dataset.kategorie = k;
    knopf.setAttribute("aria-pressed", k === "Alles");
    knopf.innerHTML = `${k}<span class="filter-reiter__anzahl">${anzahl}</span>`;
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

    const panels = [...liste.children];
    const zustand = animiert ? Flip.getState(panels) : null;
    panels.forEach((z) => (z.hidden = kategorie !== "Alles" && z.dataset.kategorie !== kategorie));
    leer.hidden = panels.some((z) => !z.hidden);

    // Flip: Panels rutschen an ihren neuen Platz, neue knallen rein, alte schrumpfen weg
    if (zustand) {
      Flip.from(zustand, {
        duration: 0.5,
        ease: "power3.inOut",
        absolute: true,
        onEnter: (el) => gsap.fromTo(el, { opacity: 0, scale: 0.5, rotation: -8 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.45, ease: "back.out(2.5)" }),
        onLeave: (el) => gsap.to(el, { opacity: 0, scale: 0.5, duration: 0.25 }),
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
    seite.querySelector(".projekt__titel").textContent = "Hoppla!";
    seite.querySelector(".projekt__text").innerHTML = '<p>Diese Ausgabe gibt’s nicht (mehr). <a href="projekte.html">Zurück zu allem Zeug</a></p>';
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
  seite.querySelector(".projekt__hauptbild").innerHTML = p.video
    ? `<video src="${p.video}" poster="${p.bild}" controls loop muted playsinline></video>`
    : `<img src="${p.bild}" alt="${sicher(p.titel)}">`;

  seite.querySelector(".projekt__text").innerHTML = (p.beschreibung || "")
    .split("\n")
    .filter(Boolean)
    .map((absatz) => `<p>${sicher(absatz)}</p>`)
    .join("");

  const galerie = (bilder) =>
    bilder.map((src) => `<figure class="panel"><img src="${src}" alt="" loading="lazy"></figure>`).join("");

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

// ---------- Panels knallen beim Scrollen rein ----------
function reinknallen() {
  if (!window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  // nur Elemente im Heft, nicht auf dem Cover
  document.querySelectorAll(".seite .panel:not(.splash), .seite .titel, .seite .blase:not(.splash .blase), .socials--gross a").forEach((el, i) => {
    gsap.from(el, {
      scale: 0.85,
      rotation: i % 2 ? 3 : -3,
      opacity: 0,
      duration: 0.5,
      ease: "back.out(2)",
      clearProps: "transform,opacity",   // danach gelten wieder die Hover-Effekte aus dem CSS
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
    });
  });
  // Positionen neu berechnen: was beim Laden schon im Bild ist, knallt sofort rein
  ScrollTrigger.refresh();
}

// ---------- Soundwörter und Doodles knallen auf ----------
// Über die Position im Fenster (nicht IntersectionObserver), weil die
// Elemente vorher auf Grösse 0 stehen.
function knallen() {
  const offen = new Set(document.querySelectorAll(".knallt"));
  function pruefen() {
    offen.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.85 && r.bottom > -200) {
        el.classList.add("ist-da");
        offen.delete(el);
      }
    });
    if (!offen.size) removeEventListener("scroll", pruefen);
  }
  addEventListener("scroll", pruefen, { passive: true });
  pruefen();
}

// ---------- Winkende Figur ----------
// Tauscht im <img> die 6 Hallo-Frames durch. Das erste Frame ist sofort
// sichtbar (steht im HTML), die anderen werden im Hintergrund vorgeladen.
function winkFigur(img) {
  const quellen = [1, 2, 3, 4, 5, 6].map((n) => `assets/img/figuren/hallo/${String(n).padStart(3, "0")}.png`);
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
    winken(dauer = 2000) {
      figur.start();
      setTimeout(figur.stopp, dauer);
    },
  };
  return figur;
}

// Alle winkenden Figuren: Hover, Antippen und einmal von selbst beim Hinscrollen
function halloFiguren() {
  document.querySelectorAll(".hallo-figur").forEach((img) => {
    const figur = winkFigur(img);
    img.addEventListener("pointerenter", figur.start);
    img.addEventListener("pointerleave", figur.stopp);
    img.addEventListener("click", () => figur.winken(1500));
    new IntersectionObserver(([e], beobachter) => {
      if (!e.isIntersecting) return;
      setTimeout(() => figur.winken(2200), 600);
      beobachter.disconnect();
    }, { threshold: 0.6 }).observe(img);
  });
}

// ---------- Aktive Register-Lasche ----------
// Die Lasche des Abschnitts, der gerade zu sehen ist, steht weiter heraus.
function aktiveLasche() {
  const laschen = [...document.querySelectorAll(".lasche")];
  const idVon = (l) => l.dataset.abschnitt || l.getAttribute("href").replace("#", "");
  const abschnitte = laschen.map((l) => document.getElementById(idVon(l)));

  // Aktiv ist der letzte Abschnitt, dessen Anfang schon über der Bildschirmmitte liegt
  function aktualisieren() {
    let aktiv = abschnitte[0];
    abschnitte.forEach((a) => {
      if (a && a.getBoundingClientRect().top < innerHeight / 2) aktiv = a;
    });
    laschen.forEach((l) => l.classList.toggle("ist-aktiv", idVon(l) === aktiv.id));
  }
  addEventListener("scroll", aktualisieren, { passive: true });
  aktualisieren();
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
      ctx.strokeStyle = `rgba(20, 20, 20, ${0.6 * (1 - alter)})`;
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

// ---------- Start ----------
tuscheSpur();
knallen();

if (document.querySelector(".splash")) {
  intro();
  aktiveLasche();
  halloFiguren();
  highlights().then(reinknallen);
  // Sprung auf einen Abschnitt (z. B. index.html#post): nach dem Laden nochmal hinspringen
  if (location.hash) {
    addEventListener("load", () => document.querySelector(location.hash)?.scrollIntoView({ behavior: "instant" }));
  }
}
if (document.querySelector(".zeug__liste")) {
  gsap.registerPlugin(Flip);
  projektListe().then(reinknallen);
}
if (document.querySelector(".projekt")) projektDetail().then(reinknallen);
