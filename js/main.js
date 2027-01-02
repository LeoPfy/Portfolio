// ==========================================================================
// Skizzenbuch – Animationen
// ==========================================================================

// Timer und Scroll-Horcher der offenen Seite: werden beim Umblättern abgeräumt
let beimVerlassen = [];

function imBild(el) {
  const r = el.getBoundingClientRect();
  return r.top < innerHeight && r.bottom > 0;
}

// ---------- Line Boil ----------
// Alle Elemente mit filter: url(#boil-0) bekommen reihum leicht andere
// Verzerrungen. So "zittern" die Linien wie bei einer gezeichneten Animation.
function lineBoil() {
  const elemente = [...document.querySelectorAll("*")].filter(
    (el) => getComputedStyle(el).filter.includes("boil")
  );
  let bild = 0;
  const timer = setInterval(() => {
    bild = (bild + 1) % 3;
    elemente.forEach((el) => (el.style.filter = `url(#boil-${bild})`));
  }, 140);
  beimVerlassen.push(() => clearInterval(timer));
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
  return Promise.all(bilder.map(bildGeladen)).then(() => bilder);
}
function bildGeladen(img) {
  if (img.complete) return Promise.resolve();
  return new Promise((fertig) => ["load", "error"].forEach((e) => img.addEventListener(e, fertig, { once: true })));
}

// ---------- Der Name zeichnet sich selbst ----------
async function schriftzug(seite) {
  const canvas = seite.querySelector(".schriftzug__canvas");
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
// Beim ersten Besuch: der Umschlag klappt mitsamt dem roten Band nach links auf.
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
        .to(".cover__deckel", { rotationY: -165, duration: 1.1, ease: "power2.inOut" }, 0.1)
        .to(cover, { opacity: 0, duration: 0.3 }, "-=0.3");
      // Sicherheitsnetz, falls der Browser Animationen pausiert
      setTimeout(() => { html.classList.remove("mit-cover"); fertig(); }, 2500);
    };
    cover.addEventListener("click", oeffnen);
    addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") oeffnen(); });
  });
}

// ---------- Startseite: Ablauf ----------
// Der Name zeichnet sich nur beim ersten Mal. Blättert man später zurück, steht er schon da.
let nameSteht = false;
async function nameHinstellen(seite) {
  const canvas = seite.querySelector(".schriftzug__canvas");
  const bild = new Image();
  bild.src = "assets/img/marke/schriftzug/101.png";   // das letzte Bild der Zeichnung
  await bildGeladen(bild);
  canvas.width = bild.naturalWidth;
  canvas.height = bild.naturalHeight;
  canvas.getContext("2d").drawImage(bild, 0, 0);
  seite.querySelector(".vorne__untertitel").style.opacity = 1;
  seite.querySelector(".scroll-hinweis").style.opacity = 1;
}

async function intro(seite) {
  if (nameSteht) return;
  nameSteht = true;
  await coverAufklappen();
  await schriftzug(seite);

  gsap.to(seite.querySelector(".vorne__untertitel"), { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" });
  gsap.to(seite.querySelector(".scroll-hinweis"), { opacity: 1, duration: 0.6, delay: 0.8 });
}

// ---------- Daumenkino ----------
// Der Abschnitt ist höher als der Bildschirm, die Bühne darin bleibt per
// CSS (position: sticky) stehen. Der Scroll-Fortschritt durch den Abschnitt
// bestimmt, welches Frame gezeigt wird – vorwärts wie rückwärts.
// Vorbereiten: Höhe setzen und das erste Bild zeigen
function daumenkinosAufbauen(seite) {
  return Promise.all([...seite.querySelectorAll(".daumenkino")].map(async (kino) => {
    // Scroll-Strecke: Bildschirmhöhe + data-strecke (in Prozent der Bildschirmhöhe)
    kino.style.height = `calc(100vh + ${kino.dataset.strecke}vh)`;
    const canvas = kino.querySelector(".daumenkino__canvas");
    const [bild] = await ladeFrames(kino.dataset.frames, 1);
    if (!bild.naturalWidth) return;
    canvas.width = bild.naturalWidth;
    canvas.height = bild.naturalHeight;
    canvas.getContext("2d").drawImage(bild, 0, 0);
  }));
}
function daumenkinos(seite) {
  seite.querySelectorAll(".daumenkino").forEach((kino) => {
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
// Kommt man aus dem CMS (?vorschau=…), sind auch versteckte Werke dabei. Das geht nur mit Login.
const vorschauId = new URLSearchParams(location.search).get("vorschau");
let datenCache = null;
function ladeDaten() {
  const normal = () => fetch("data/projekte.json", { cache: "no-cache" }).then((r) => r.json());
  datenCache ??= vorschauId
    ? fetch("admin/vorschau.php").then((r) => (r.ok ? r.json() : normal())).catch(normal)
    : normal();
  return datenCache;
}
const ladeProjekte = async () => (await ladeDaten()).projekte;

// Balken unten in der Vorschau: zurück zum Bearbeiten
function vorschauBalken() {
  if (!/^\d+$/.test(vorschauId || "")) return;
  const balken = document.createElement("p");
  balken.className = "vorschau-balken";
  balken.innerHTML = `Vorschau <a href="admin/werk.php?id=${vorschauId}">weiter bearbeiten</a>`;
  document.body.append(balken);
}

// Text sicher ins HTML einsetzen (keine Sonderzeichen-Überraschungen)
function sicher(text = "") {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML.replaceAll('"', "&quot;");   // auch in Attributen sicher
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
  li.dataset.kategorien = JSON.stringify(p.kategorien || []);
  li.style.setProperty("--r", `${schraeglage(p.slug, unordentlich ? 7 : 3)}deg`);
  if (unordentlich) {
    li.style.setProperty("--dx", `${schraeglage(p.slug + "x", 30)}px`);
    li.style.setProperty("--dy", `${schraeglage(p.slug + "y", 24)}px`);
  }
  li.innerHTML = `
    <a href="projekt.html?p=${encodeURIComponent(p.slug)}">
      <span class="eingeklebt zettel__bild">
        ${klebebaender(p.slug)}
        ${p.bild ? `<img src="${p.bild}" alt="" loading="lazy">` : ""}
      </span>
      <span class="zettel__titel">${sicher(p.titel)}</span>
      <span class="zettel__notiz">${sicher([p.notiz, p.jahr].filter(Boolean).join(" · "))}</span>
    </a>`;
  return li;
}

// ---------- Startseite: die neusten Arbeiten als Collage ----------
// Die ersten Projekte in data/projekte.json sind die neusten.
async function neusteArbeiten(seite, anzahl = 3) {
  const collage = seite.querySelector(".collage");
  const projekte = (await ladeProjekte()).slice(0, anzahl);
  projekte.forEach((p, i) => collage.append(zettel(p, i, true)));
}

// ---------- Projekte-Seite: eingeklebte Karten + Filter ----------
async function projektListe(seite, url) {
  const liste = seite.querySelector(".zeug__liste");
  const reiter = seite.querySelector(".filter-reiter");
  const leer = seite.querySelector(".zeug__leer");
  const projekte = await ladeProjekte();

  projekte.forEach((p, i) => liste.append(zettel(p, i)));

  // Filter-Knöpfe: immer alle Kategorien, in dieser Reihenfolge (leere zeigen den Leer-Hinweis)
  const kategorien = ["Alles", ...(await ladeDaten()).kategorien];
  kategorien.forEach((k) => {
    const anzahl = k === "Alles" ? projekte.length : projekte.filter((p) => p.kategorien?.includes(k)).length;
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = "filter-reiter__knopf";
    knopf.dataset.kategorie = k;
    knopf.setAttribute("aria-pressed", k === "Alles");
    knopf.innerHTML = `${sicher(k)} <span class="filter-reiter__anzahl">${anzahl}</span>`;
    reiter.append(knopf);
  });

  // Gewählte Kategorie auch in der Adresse merken (?kategorie=Animation)
  const start = url.searchParams.get("kategorie");
  if (start && kategorien.includes(start)) filtern(start, false);

  reiter.addEventListener("click", (e) => {
    const knopf = e.target.closest("button");
    if (knopf) filtern(knopf.dataset.kategorie, true);
  });

  function filtern(kategorie, animiert) {
    reiter.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kategorie === kategorie));
    if (animiert) {
      kategorie === "Alles" ? url.searchParams.delete("kategorie") : url.searchParams.set("kategorie", kategorie);
      history.replaceState(null, "", url);
    }

    const zettel = [...liste.children];
    const zustand = animiert ? Flip.getState(zettel) : null;
    zettel.forEach((z) => (z.hidden = kategorie !== "Alles" && !JSON.parse(z.dataset.kategorien).includes(kategorie)));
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
async function projektDetail(blatt, url) {
  const projekte = await ladeProjekte();
  const slug = url.searchParams.get("p");
  const index = projekte.findIndex((p) => p.slug === slug);
  const seite = blatt.querySelector(".projekt");

  if (index < 0) {
    seite.querySelector(".projekt__titel").textContent = "Seite rausgerissen";
    seite.querySelector(".projekt__text").innerHTML = '<p>Dieses Projekt ist nicht mehr im Heft. Oder war nie drin. <a href="projekte.html">Zu allen Werken</a></p>';
    seite.querySelector(".projekt__hauptbild").hidden = true;
    seite.querySelector(".naechstes").hidden = true;
    return;
  }

  const p = projekte[index];
  blatt.dataset.titel = `${p.titel} – Leo Pfyl`;
  seite.querySelector(".projekt__titel").textContent = p.titel;
  seite.querySelector(".projekt__notiz").textContent = p.notiz || "";

  // Infos: nur anzeigen, was vorhanden ist
  const infos = { Jahr: p.jahr, Kategorie: (p.kategorien || []).join(", "), Tools: p.tools, "Für": p.auftraggeber };
  seite.querySelector(".projekt__infos").innerHTML = Object.entries(infos)
    .filter(([, wert]) => wert)
    .map(([name, wert]) => `<div><dt>${name}</dt><dd>${sicher(String(wert))}</dd></div>`)
    .join("");

  // Titelbild neben dem Text. Gibt es ein Video, steht der Text allein in der Mitte
  const haupt = seite.querySelector(".projekt__hauptbild");
  const videos = p.videos || (p.video ? [{ datei: p.video }] : []);
  haupt.hidden = !p.bild || videos.length > 0;
  seite.querySelector(".projekt__haupt").classList.toggle("nur-text", haupt.hidden);
  if (!haupt.hidden) {
    haupt.insertAdjacentHTML("beforeend", `<img src="${p.bild}" alt="${sicher(p.titel)}">`);
    // Gleiche Fläche für alle: Hochformate werden schmaler, Querformate breiter
    const bild = haupt.lastElementChild;
    const einpassen = () => {
      const format = bild.naturalWidth / bild.naturalHeight;
      if (format > 0) haupt.style.setProperty("--breite", `${Math.min(360, Math.round(250 * Math.sqrt(format)))}px`);
    };
    bild.addEventListener("load", einpassen);
    if (bild.complete) einpassen();
  }

  // Videos über dem Text: eines gross, mehrere nebeneinander.
  // #t=0.1 zeigt vor dem Abspielen das erste Bild des Videos, nicht das Titelbild
  if (videos.length) {
    const reihe = seite.querySelector(".projekt__videos");
    const mehrere = videos.length > 1;
    reihe.hidden = false;
    reihe.classList.toggle("sind-mehrere", mehrere);
    reihe.innerHTML = videos
      .map((v, i) => `
        <figure class="eingeklebt projekt__video" style="--r: ${mehrere ? [-1.2, 0.8, -0.6][i % 3] : 0}deg">
          <img class="klebeband klebeband--links" src="assets/img/deko/klebeband-${(i % 3) + 1}.png" alt="">
          <img class="klebeband klebeband--rechts" src="assets/img/deko/klebeband-${((i + 1) % 3) + 1}.png" alt="">
          <video src="${v.datei}#t=0.1" controls playsinline preload="metadata" aria-label="Video: ${sicher(v.titel || p.titel)}"></video>
          ${v.titel ? `<figcaption>${sicher(v.titel)}</figcaption>` : ""}
        </figure>`)
      .join("");
  }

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
  if (p.seiten?.length) heftAufbauen(seite.querySelector(".projekt__heft"), p.seiten, p.titel);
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

// ---------- Heft zum Durchblättern (Broschüren, Magazine) ----------
// Am Computer immer eine Doppelseite, das Cover liegt allein; auf dem Handy einzelne Seiten.
function heftAufbauen(bereich, seiten, titel) {
  const schmal = matchMedia("(max-width: 700px)");
  bereich.hidden = false;
  bereich.querySelector(".heft-platz").innerHTML = `
    <div class="heft" role="group" aria-label="Heft zum Durchblättern">
      <div class="heft__buch">
        <div class="heft__seite heft__seite--links"></div>
        <div class="heft__seite heft__seite--rechts"></div>
      </div>
      <div class="heft__leiste">
        <button type="button" class="heft__zurueck" aria-label="Zurückblättern">←</button>
        <span class="heft__stand" role="status"></span>
        <button type="button" class="heft__weiter" aria-label="Weiterblättern">→</button>
        <button type="button" class="heft__gross">Gross ansehen</button>
      </div>
    </div>`;
  const platz = bereich.querySelector(".heft-platz");
  const heft = platz.firstElementChild;
  const [buch, links, rechts, stand, zurueck, weiter, gross] =
    [".heft__buch", ".heft__seite--links", ".heft__seite--rechts", ".heft__stand", ".heft__zurueck", ".heft__weiter", ".heft__gross"].map((s) => heft.querySelector(s));

  // Aufschläge: [links, rechts] mit Seitennummern ab 0, null = keine Seite
  let aufschlaege, jetzt = 0, blaettert = false;
  function einteilen() {
    const seite = aufschlaege ? aufschlaege[jetzt].find((n) => n !== null) : 0;
    aufschlaege = [];
    if (schmal.matches) seiten.forEach((_, n) => aufschlaege.push([null, n]));
    else for (let n = -1; n < seiten.length; n += 2) aufschlaege.push([n < 0 ? null : n, n + 1 < seiten.length ? n + 1 : null]);
    jetzt = aufschlaege.findIndex((a) => a.includes(seite));
    heft.classList.toggle("heft--einzeln", schmal.matches);
    hinlegen();
  }

  const bild = (n) => (n === null ? "" : `<img src="${seiten[n]}" alt="${sicher(titel)}, Seite ${n + 1}" draggable="false">`);
  function fuellen(feld, n) {
    if (feld.dataset.n === String(n)) return;
    feld.dataset.n = n;
    feld.innerHTML = bild(n);
  }
  function hinlegen() {
    const [l, r] = aufschlaege[jetzt];
    fuellen(links, l);
    fuellen(rechts, r);
    beschriften();
    // Nachbarseiten schon laden, damit das Blättern nicht stockt
    [jetzt + 1, jetzt - 1].forEach((i) => aufschlaege[i]?.forEach((n) => n !== null && (new Image().src = seiten[n])));
  }
  function beschriften() {
    const nummern = aufschlaege[jetzt].filter((n) => n !== null).map((n) => n + 1);
    stand.textContent = `${nummern.join("-")} von ${seiten.length}`;
    zurueck.disabled = jetzt === 0;
    weiter.disabled = jetzt === aufschlaege.length - 1;
    // ein einzelnes Blatt (Cover, Rückseite) liegt in der Mitte
    const [l, r] = aufschlaege[jetzt];
    buch.style.setProperty("--schieben", schmal.matches || (l !== null && r !== null) ? "0%" : l === null ? "-25%" : "25%");
  }

  async function blaettere(richtung) {
    const ziel = jetzt + richtung;
    if (blaettert || !aufschlaege[ziel]) return;
    blaettert = true;
    const vor = richtung > 0, alt = aufschlaege[jetzt], neu = aufschlaege[ziel];
    // Das Blatt, das sich dreht: vorne die alte, hinten die neue Seite
    const blatt = document.createElement("div");
    blatt.className = `heft__blatt heft__blatt--${vor || schmal.matches ? "rechts" : "links"}`;
    const vorne = schmal.matches ? (vor ? alt[1] : neu[1]) : vor ? alt[1] : alt[0];
    const hinten = schmal.matches ? null : vor ? neu[0] : neu[1];
    blatt.innerHTML = `<div class="heft__vorne">${bild(vorne)}</div><div class="heft__hinten">${bild(hinten)}</div>`;
    const warten = (ms) => new Promise((f) => setTimeout(f, ms));
    await Promise.race([Promise.all([...blatt.querySelectorAll("img")].map(bildGeladen)), warten(1500)]);

    jetzt = ziel;
    buch.append(blatt);
    beschriften();
    // Unter dem Blatt liegt schon die neue Seite
    if (schmal.matches) { if (vor) fuellen(rechts, neu[1]); }
    else vor ? fuellen(rechts, neu[1]) : fuellen(links, neu[0]);
    const winkel = schmal.matches ? (vor ? [0, -110] : [-110, 0]) : vor ? [0, -180] : [0, 180];
    const dauer = 650;
    const drehung = blatt.animate(winkel.map((w) => ({ transform: `rotateY(${w}deg)` })), { duration: dauer, easing: "cubic-bezier(.45,.05,.35,1)", fill: "forwards" });
    await Promise.race([drehung.finished, warten(dauer + 300)]);
    hinlegen();
    await Promise.race([Promise.all([...buch.querySelectorAll(":scope > .heft__seite img")].map(bildGeladen)), warten(500)]);
    blatt.remove();
    blaettert = false;
  }
  heft.blaettere = blaettere;

  zurueck.addEventListener("click", () => blaettere(-1));
  weiter.addEventListener("click", () => blaettere(1));
  let wischStart = null, gewischt = false;
  buch.addEventListener("touchstart", (e) => { wischStart = e.touches.length === 1 ? e.touches[0].clientX : null; gewischt = false; }, { passive: true });
  buch.addEventListener("touchend", (e) => {
    if (wischStart === null) return;
    const weg = e.changedTouches[0].clientX - wischStart;
    if (Math.abs(weg) > 40) { gewischt = true; blaettere(weg < 0 ? 1 : -1); }
  });
  buch.addEventListener("click", (e) => {
    if (gewischt) return void (gewischt = false);
    const mitte = buch.getBoundingClientRect();
    const [l, r] = aufschlaege[jetzt];
    if (l === null && !schmal.matches) return blaettere(1);      // Cover: aufschlagen
    if (r === null) return blaettere(-1);
    blaettere(e.clientX > mitte.left + mitte.width / 2 ? 1 : -1);
  });

  // Gross ansehen: das gleiche Heft in einem Fenster über allem (Esc schliesst)
  const fenster = document.createElement("dialog");
  fenster.className = "heft-fenster";
  fenster.setAttribute("aria-label", titel);
  bereich.append(fenster);
  gross.addEventListener("click", () => {
    if (fenster.open) return fenster.close();
    platz.style.minHeight = `${platz.offsetHeight}px`;           // damit die Seite darunter nicht springt
    fenster.append(heft);
    gross.textContent = "Schliessen";
    fenster.showModal();
  });
  fenster.addEventListener("close", () => {
    platz.append(heft);
    platz.style.minHeight = "";
    gross.textContent = "Gross ansehen";
    gross.focus();
  });
  fenster.addEventListener("click", (e) => e.target === fenster && fenster.close());

  // Format der Seiten vom Cover übernehmen
  const cover = new Image();
  cover.onload = () => heft.style.setProperty("--format", cover.naturalWidth / cover.naturalHeight);
  cover.src = seiten[0];
  schmal.addEventListener("change", einteilen);
  einteilen();
}

// Blättern mit den Pfeiltasten, solange die Seite offen ist
function heftTasten(heft) {
  const taste = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.("video, input, textarea")) return;
    if (e.key === "ArrowRight") heft.blaettere(1);
    if (e.key === "ArrowLeft") heft.blaettere(-1);
  };
  addEventListener("keydown", taste);
  beimVerlassen.push(() => removeEventListener("keydown", taste));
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

function ichFigur(seite) {
  // winkt die ganze Zeit
  const figur = winkFigur(seite.querySelector(".ich__figur"));
  figur.start();
  beimVerlassen.push(figur.stopp);
}

// ---------- Kritzeleien ----------
const KRITZEL_FORMAT = {
  krone: 260 / 173, blume: 260 / 227, blitz: 130 / 260, skateboard: 260 / 241, auge: 260 / 168, baum: 175 / 260,
  kirschen: 260 / 232, rakete: 118 / 260, brille: 260 / 133, stern: 242 / 260, fernseher: 260 / 253,
  dreieck: 260 / 211, flasche: 142 / 260,
};
const KRITZEL_GROESSEN = [84, 40, 62, 104, 34, 72, 48];   // längere Seite in px, reihum

// Verteilt die Kritzeleien auf dem freien Papier: überall etwa gleich viel Abstand,
// nie auf Text, Bildern oder dem roten Rand. Rechnet sich für jede Seitenlänge selbst aus.
function kritzeleienVerteilen(seite) {
  const blatt = seite.getBoundingClientRect();
  if (!blatt.width) return;
  const masse = `${Math.round(blatt.width)}x${Math.round(seite.offsetHeight / 8)}`;
  if (seite.dataset.verteilt === masse) return;
  seite.dataset.verteilt = masse;
  seite.querySelectorAll(":scope > .randkritzel").forEach((el) => el.remove());

  // 1. Was ist belegt? Bilder über ihren Platz im Layout (ohne laufende Animation), Text über die echten Zeilen
  const belegt = [];
  const bloecke = "#vorne, .daumenkino, .zettel, .foto, .eingeklebt, .heft, .fuss__figur, .knopf, button, canvas, img:not(.klebeband)";
  seite.querySelectorAll(bloecke).forEach((el) => {
    if (!el.offsetWidth || el.parentElement.closest("#vorne, .daumenkino, .zettel, .foto, .eingeklebt, .heft")) return;
    let x = 0, y = 0;
    for (let e = el; e && e !== seite; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    const ganzeBreite = el.matches("#vorne, .daumenkino");   // neben Name und Daumenkino bleibt es leer
    const band = el.matches(".zettel, .foto, .eingeklebt") ? 18 : 0;   // Klebestreifen schauen über die Ecken hinaus
    belegt.push([ganzeBreite ? 0 : x - band, y - band, ganzeBreite ? blatt.width : x + el.offsetWidth + band, y + el.offsetHeight + band]);
  });
  seite.querySelectorAll("h1, h2, p, dt, dd, a").forEach((el) => {
    if (el.closest("#vorne, .daumenkino, .zettel, .eingeklebt, .heft")) return;
    const text = document.createRange();
    text.selectNodeContents(el);
    const r = text.getBoundingClientRect();
    if (r.width) belegt.push([r.left - blatt.left, r.top - blatt.top, r.right - blatt.left, r.bottom - blatt.top]);
  });
  const rand = parseFloat(getComputedStyle(seite).paddingLeft) - 32;   // der rote Strich
  belegt.push([rand, 0, rand, seite.offsetHeight]);

  // 2. Freie Punkte mit ihrem Abstand zum nächsten Hindernis
  const schmal = blatt.width < 700;
  const luft = schmal ? 10 : 24;
  const punkte = [];
  for (let y = 30; y < seite.offsetHeight - 30; y += 14) {
    for (let x = 20; x < blatt.width - 30; x += 14) {
      const frei = x < rand ? 8 : luft;      // links vom roten Strich ist es eng
      let platz = Math.min(x, blatt.width - 16 - x, y, seite.offsetHeight - y);
      for (const [l, o, r, u] of belegt) {
        const d = Math.hypot(Math.max(l - x, 0, x - r), Math.max(o - y, 0, y - u));
        if (d < platz) platz = d;
        if (platz < frei) break;
      }
      if (platz - frei >= 12) punkte.push({ x, y, platz: platz - frei, naechste: Infinity });
    }
  }

  // 3. Immer den Platz nehmen, der am dichtesten an den bisherigen liegt, aber nie näher als der Abstand
  const abstand = schmal ? 230 : 400;
  const namen = Object.keys(KRITZEL_FORMAT);
  const versatz = { "index.html": 0, "projekte.html": 4, "projekt.html": 7, "ich.html": 2, "post.html": 10 }[seite.dataset.seite] ?? 5;
  for (let n = 0; n < 80; n++) {
    let ort = null, radius;
    for (const wunsch of [KRITZEL_GROESSEN[(n + versatz) % KRITZEL_GROESSEN.length] * (schmal ? 0.7 : 1), 48, 30]) {
      radius = wunsch / 2;
      for (const p of punkte) {
        if (p.platz < radius || p.naechste - radius < abstand) continue;
        if (!ort || p.naechste < ort.naechste) ort = p;
      }
      if (ort) break;
    }
    if (!ort) break;
    for (const p of punkte) p.naechste = Math.min(p.naechste, Math.hypot(p.x - ort.x, p.y - ort.y) - radius);

    const name = namen[(n + versatz) % namen.length], format = KRITZEL_FORMAT[name];
    const breite = format > 1 ? radius * 2 : radius * 2 * format;
    const el = document.createElement("i");
    el.className = `randkritzel${n % 2 ? " randkritzel--schwarz" : ""}`;
    el.setAttribute("aria-hidden", "true");
    const bild = `url("${KRITZEL_ORDNER}doodle-${name}.png")`;
    el.style.webkitMaskImage = el.style.maskImage = bild;
    Object.entries({ "--format": format, "--w": `${breite}px`, "--x": `${ort.x - breite / 2}px`, "--y": `${ort.y - breite / format / 2}px`, "--r": `${((n * 47) % 37) - 18}deg` })
      .forEach(([k, v]) => el.style.setProperty(k, v));
    seite.append(el);
  }
}
const KRITZEL_ORDNER = document.querySelector('script[src*="main.js"]').src.replace(/js\/main\.js.*$/, "assets/img/deko/");

// Neu verteilen, wenn sich die Seite verändert (Filter, Fenstergrösse, nachgeladene Bilder)
function kritzeleienBeobachten(seite) {
  let timer;
  const neu = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { kritzeleienVerteilen(seite); setTimeout(() => dispatchEvent(new Event("scroll")), 60); }, 250);
  };
  const waechter = new ResizeObserver(neu);
  waechter.observe(seite);
  beimVerlassen.push(() => { clearTimeout(timer); waechter.disconnect(); });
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
function kritzeln(seite) {
  // Bewusst über die Position im Fenster und nicht mit IntersectionObserver:
  // die Randkritzel sind per clip-path unsichtbar und würden sonst nie "gesehen".
  function pruefen() {
    seite.querySelectorAll(".notiz:not(.ist-gezeichnet), .randkritzel:not(.ist-gezeichnet)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.85 && r.bottom > 0) el.classList.add("ist-gezeichnet");
    });
  }
  addEventListener("scroll", pruefen, { passive: true });
  beimVerlassen.push(() => removeEventListener("scroll", pruefen));
  pruefen();
}

// ---------- Bilder werden hingeklebt ----------
// Beim Scrollen fallen Bilder leicht schräg aufs Papier, dann klatscht das Klebeband drauf.
function hinkleben(seite, umgeblaettert) {
  seite.querySelectorAll(".foto, .zettel, .eingeklebt:not(.zettel__bild)").forEach((el) => {
    if (umgeblaettert && imBild(el)) return;   // klebt schon, man hat es beim Umblättern gesehen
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

// ---------- Eine Seite aufbauen und starten ----------
// Aufbauen: alles, was die Seite zum Anschauen braucht (geht auch, wenn sie noch unsichtbar bereitliegt)
function aufbauen(seite, url) {
  seite.dataset.seite = url.pathname.split("/").pop() || "index.html";
  const teile = [daumenkinosAufbauen(seite)];
  if (seite.querySelector(".schriftzug") && nameSteht) teile.push(nameHinstellen(seite));
  if (seite.querySelector(".collage")) teile.push(neusteArbeiten(seite));
  if (seite.querySelector(".zeug__liste")) teile.push(projektListe(seite, url));
  if (seite.querySelector(".projekt")) teile.push(projektDetail(seite, url));
  return Promise.all(teile);
}

// Starten: Bewegung und alles, was aufs Scrollen reagiert (erst, wenn die Seite wirklich offen ist)
function starten(seite, umgeblaettert) {
  if (seite.dataset.titel) document.title = seite.dataset.titel;
  lineBoil();
  kritzeleienVerteilen(seite);
  kritzeln(seite);
  kritzeleienBeobachten(seite);
  daumenkinos(seite);
  hinkleben(seite, umgeblaettert);
  if (seite.querySelector(".schriftzug")) intro(seite);
  if (seite.querySelector(".ich__figur")) ichFigur(seite);
  if (seite.querySelector(".heft")) heftTasten(seite.querySelector(".heft"));
  if (seite.querySelector(".fehlerseite__kino")) fehlerKino();
  ScrollTrigger.refresh();
}

// ---------- Umblättern zwischen den Seiten ----------
// Es wird nie neu geladen: die neue Seite wird im Hintergrund geholt und unsichtbar aufgebaut,
// sobald die Maus auf einem Link ist. Nach dem Umblättern wird genau dieses Blatt zur offenen Seite.
// Weiter hinten im Heft: das aktuelle Blatt klappt links weg, darunter liegt die neue Seite.
// Weiter vorne: die neue Seite klappt von links über die aktuelle.
// Damit es flüssig läuft, wird nur der sichtbare Ausschnitt bewegt: er wird in schmale Streifen
// zerlegt, die aneinanderhängen wie Glieder. Jeder knickt ein bisschen mehr ab = Biegung.
const PLATZ_IM_HEFT = { "index.html": 0, "projekte.html": 1, "projekt.html": 1.5, "ich.html": 2, "post.html": 3 };

function blaettern() {
  let seite = document.querySelector(".seite");
  const laschen = [...document.querySelectorAll(".lasche")];
  const datei = (url) => url.pathname.split("/").pop() || "index.html";
  const platz = (url) => PLATZ_IM_HEFT[datei(url)];
  // Fehlerseite und Unbekanntes: normale Links
  if (!seite || seite.querySelector(".fehlerseite__kino") || platz(new URL(location)) === undefined) return;

  const DAUER = 700;
  const STREIFEN = 6;
  const pause = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
  let offen = new URL(location);   // die Adresse der aufgeschlagenen Seite
  let laeuft = false;

  // ----- neue Seite holen und unsichtbar aufbauen -----
  let vorschau = null;   // { ziel, huelle, bereit }
  function vorladen(ziel) {
    if (vorschau?.ziel === ziel) return vorschau;
    vorschau?.huelle.remove();
    const huelle = document.createElement("div");
    huelle.className = "blatt-vorschau";
    huelle.inert = true;
    document.body.prepend(huelle);

    async function holen() {
      const antwort = await fetch(ziel);
      if (!antwort.ok) throw new Error(`Seite nicht gefunden: ${ziel}`);
      const doc = new DOMParser().parseFromString(await antwort.text(), "text/html");
      const neu = document.importNode(doc.querySelector(".seite"), true);
      neu.dataset.titel = doc.title;
      huelle.append(neu);
      await aufbauen(neu, new URL(ziel));
      // was gleich zu sehen ist, soll schon geladen und gezeichnet sein
      const bilder = [...neu.querySelectorAll("img")].filter(imBild);
      bilder.forEach((b) => (b.loading = "eager"));
      await Promise.race([Promise.all(bilder.map(bildGeladen)), pause(1200)]);
      kritzeleienVerteilen(neu);
      neu.querySelectorAll(".notiz, .randkritzel").forEach((el) => imBild(el) && el.classList.add("ist-gezeichnet"));
      return neu;
    }
    const bereit = holen();
    bereit.catch(() => { if (vorschau?.huelle === huelle) vorschau = null; huelle.remove(); });
    return (vorschau = { ziel, huelle, bereit });
  }

  // den sichtbaren Teil einer Seite als Kette von Streifen nachbauen
  async function streifenBauen(quelle, scroll) {
    const r = seite.getBoundingClientRect();
    const breite = r.width / STREIFEN;
    const papier = getComputedStyle(seite);
    const buehne = document.createElement("div");
    buehne.className = "blaetter-buehne";
    buehne.inert = true;
    buehne.style.left = `${r.left}px`;
    buehne.style.width = `${r.width}px`;
    buehne.style.visibility = "hidden";
    const gemalt = quelle.querySelectorAll("canvas");
    const glieder = [];
    let eltern = buehne;
    for (let k = 0; k < STREIFEN; k++) {
      const glied = document.createElement("div");
      glied.className = "blaetter-glied";
      glied.style.left = k === 0 ? "0" : `${breite}px`;
      glied.style.width = `${breite}px`;
      const ausschnitt = document.createElement("div");
      ausschnitt.className = "blaetter-ausschnitt";
      const kopie = quelle.cloneNode(true);
      kopie.classList.add("blaetter-kopie");
      kopie.style.left = `${-k * breite}px`;
      kopie.style.width = `${r.width}px`;
      // gezeichnete Canvas (Schriftzug, Daumenkino) mitnehmen
      kopie.querySelectorAll("canvas").forEach((c, i) => {
        if (!gemalt[i]?.width) return;
        c.width = gemalt[i].width;
        c.height = gemalt[i].height;
        c.getContext("2d").drawImage(gemalt[i], 0, 0);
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
    glieder.forEach((g) => (g.ausschnitt.scrollTop = scroll));   // gleicher Ausschnitt wie auf dem Bildschirm
    // kurz warten, bis die kopierten Bilder da sind, sonst blitzen sie beim Blättern auf
    const bilder = [...buehne.querySelectorAll("img")].filter(imBild);
    bilder.forEach((b) => (b.loading = "eager"));
    await Promise.race([Promise.allSettled(bilder.map((b) => b.decode())), pause(200)]);
    return { buehne, glieder };
  }

  // Ablauf von flach (0) bis ganz umgeblättert (1); rückwärts für "zurück"
  function bewegen({ buehne, glieder }, rueckwaerts) {
    buehne.style.visibility = "";
    const zeit = { duration: DAUER, easing: "cubic-bezier(.5, .1, .6, .9)", fill: "both", direction: rueckwaerts ? "reverse" : "normal" };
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
    // Sicherheitsnetz, falls der Browser Animationen pausiert
    return Promise.race([animationen[0].finished, pause(DAUER + 500)]);
  }

  // das vorbereitete Blatt wird zur offenen Seite, ohne Neuladen
  function aufschlagen(neu, huelle) {
    beimVerlassen.forEach((aufraeumen) => aufraeumen());
    beimVerlassen = [];
    ScrollTrigger.getAll().forEach((st) => st.kill());
    seite.replaceWith(neu);
    huelle.remove();
    vorschau = null;
    seite = neu;
    scrollTo({ top: 0, behavior: "instant" });
    starten(seite, true);
  }

  async function umblaettern(ziel, neuerEintrag) {
    laeuft = true;
    const url = new URL(ziel);
    laschen.forEach((l, n) => {
      const an = n === Math.floor(platz(url));
      l.classList.toggle("ist-aktiv", an);   // Lasche springt sofort nach vorne
      an ? l.setAttribute("aria-current", "page") : l.removeAttribute("aria-current");
    });
    const vorwaerts = platz(url) >= platz(offen);
    const { huelle, bereit } = vorladen(ziel);
    const neu = await bereit;

    const streifen = vorwaerts ? await streifenBauen(seite, scrollY) : await streifenBauen(neu, 0);
    if (vorwaerts) {
      huelle.classList.add("ist-sichtbar");
      seite.style.visibility = "hidden";
    }
    await bewegen(streifen, !vorwaerts);

    if (neuerEintrag) {
      history.scrollRestoration = "manual";
      history.pushState(null, "", ziel);
    }
    try { sessionStorage.setItem("cover-gesehen", "1"); } catch (_) {}   // das Heft ist ja schon offen
    offen = url;
    aufschlagen(neu, huelle);
    streifen.buehne.remove();
    laeuft = false;
  }

  // alle Links auf Seiten im Heft: Laschen, Werke, "Zeig mir alles", "alle Werke", ...
  function heftLink(e) {
    const a = e.target.closest?.("a[href]");
    if (!a || a.target === "_blank") return null;
    const url = new URL(a.href);
    return url.origin === location.origin && !url.hash && platz(url) !== undefined ? url : null;
  }
  const gleicheSeite = (url) => datei(url) === datei(offen) && url.searchParams.get("p") === offen.searchParams.get("p");

  let timer;
  const bald = (e) => {
    clearTimeout(timer);
    const url = heftLink(e);
    if (url && !gleicheSeite(url)) timer = setTimeout(() => laeuft || vorladen(url.href), 60);
  };
  document.addEventListener("pointerover", bald);
  document.addEventListener("focusin", bald);

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // neuer Tab usw.: normal
    const url = heftLink(e);
    if (!url) return;
    e.preventDefault();
    if (laeuft) return;
    clearTimeout(timer);
    if (gleicheSeite(url)) return scrollTo({ top: 0, behavior: "smooth" });
    umblaettern(url.href, true).catch(() => (location.href = url.href));   // klappt etwas nicht: normal laden
  });

  // Zurück- und Vorwärts-Knopf des Browsers blättern auch
  addEventListener("popstate", () => {
    const url = new URL(location);
    if (gleicheSeite(url)) return;           // nur ein Sprung innerhalb der Seite
    if (laeuft || platz(url) === undefined) return location.reload();
    url.hash = "";
    umblaettern(url.href, false).catch(() => location.reload());
  });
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

vorschauBalken();
gsap.registerPlugin(ScrollTrigger);
if (window.Flip) gsap.registerPlugin(Flip);
seitenStapel();
tuscheSpur();
blaettern();
addEventListener("load", () => ScrollTrigger.refresh());   // Bilder geladen: Positionen neu berechnen

const ersteSeite = document.querySelector(".seite");
aufbauen(ersteSeite, new URL(location))
  .catch((fehler) => console.error(fehler))                // auch ohne Projektdaten soll der Rest laufen
  .then(() => starten(ersteSeite, false));
