/* Leistungsseite „Die Handschrift“.
   Ohne dieses Skript bleibt die Seite vollständig lesbar: alle Angebote, Beispielseiten,
   eine Bildergalerie statt 3D und alle Preise stehen im HTML.
   Das Skript ergänzt Bewegung entlang des Scrollens, die Bedienelemente der Beispiele
   und lädt den Ring (assets/js/handschrift-ring.js) erst, wenn er gebraucht wird. */
(() => {
  const page = document.querySelector("main.hs");
  if (!page) return;
  const root = document.documentElement;
  root.classList.add("hs-js");
  const $ = (s, r = page) => r.querySelector(s);
  const all = (s, r = page) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (x, a, b) => clamp((x - a) / (b - a));
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 820px)");
  const scriptUrl = document.currentScript?.src || location.href;
  let paused = false;
  const motion = () => !reduce.matches && !paused;
  const setVar = (el, name, value) => el && el.style.setProperty(name, value);

  /* ---------- Monatsangebote: Karten werden zu Aufklappern (unverändert übernommen) ---------- */
  const replay = (el) => {
    if (!el || !motion()) return;
    el.classList.remove("appear");
    requestAnimationFrame(() => { if (!el.hidden) el.classList.add("appear"); });
  };
  const planCandidates = all("a[data-plan]").map((link) => ({ link, key: link.dataset.plan, panel: document.getElementById("umfang-" + link.dataset.plan) }));
  const planButtons = planCandidates.every(({ panel }) => panel) ? planCandidates.map(({ link, key, panel }) => {
    const button = document.createElement("button");
    button.type = "button";
    for (const attr of ["class", "data-plan", "aria-labelledby"]) button.setAttribute(attr, link.getAttribute(attr));
    button.setAttribute("aria-controls", panel.id);
    button.append(...link.childNodes);
    link.replaceWith(button);
    return { key, button, panel };
  }) : [];
  const setPlan = (key = "", animate = false) => {
    for (const { key: name, button, panel } of planButtons) {
      const open = name === key;
      const changed = panel.hidden === open;
      button.setAttribute("aria-expanded", String(open));
      panel.hidden = !open;
      if (open && changed && animate) replay(panel);
      else if (!open) panel.classList.remove("appear");
    }
  };
  setPlan();
  for (const { key, button, panel } of planButtons) {
    button.addEventListener("click", () => setPlan(panel.hidden ? key : "", true));
    const escape = (e) => {
      if (e.key !== "Escape" || panel.hidden) return;
      setPlan();
      button.focus({ preventScroll: true });
    };
    button.addEventListener("keydown", escape);
    panel.addEventListener("keydown", escape);
  }

  /* ---------- Hinweisknöpfe der Beispielseiten ---------- */
  for (const knopf of all(".sa-knopf[aria-controls]")) {
    const hinweis = document.getElementById(knopf.getAttribute("aria-controls"));
    if (!hinweis) continue;
    knopf.addEventListener("click", () => {
      const open = knopf.getAttribute("aria-expanded") !== "true";
      knopf.setAttribute("aria-expanded", String(open));
      hinweis.hidden = !open;
    });
  }

  /* ---------- Elemente ---------- */
  const hero = $(".hs-auftakt");
  const papier = $(".hs-papier");
  const pauseBtn = $(".hs-pause");
  const dock = $(".hs-dock");
  const nav = $(".hs-kapitelnav");
  const navLinks = all(".hs-kapitelnav a");
  const navLine = $(".hs-kapitelnav__linie");
  const kompakt = $("#kompakt");
  const kompaktText = $(".hs-kompakt .hs-kapitel__text");
  const fenster = $(".hs-fenster");
  const flaeche = $(".hs-fenster__flaeche");
  const onepager = $(".sa--onepager");
  const raum = $(".hs-raum");
  const buehne = $(".hs-buehne");
  const buehneFlaeche = $(".hs-buehne__flaeche");
  const schritte = all(".hs-schritte > li");
  const austritt = $(".hs-austritt");
  const erlebnis = $("#erlebnis-3d");
  const objekt = $(".hs-objekt");
  const bogen = $(".hs-bogen");
  const finaleLinie = $(".hs-finale__linie");
  const finale = $(".hs-finale");
  const chapters = ["kompakt", "praesenz", "dynamik", "erlebnis-3d"].map((id) => document.getElementById(id));

  /* ---------- Messungen (nur bei Größenänderung, nicht pro Bild) ---------- */
  let M = {};
  const absTop = (el) => el.getBoundingClientRect().top + scrollY;
  const measure = () => {
    const vh = innerHeight, vw = innerWidth;
    const kopf = parseFloat(getComputedStyle(page).getPropertyValue("--kopf")) || 84;
    M = {
      vh, vw, kopf,
      hero: hero ? { top: absTop(hero), h: hero.offsetHeight } : null,
      dock: dock ? absTop(dock) : 0,
      kompakt: kompakt ? { top: absTop(kompakt), h: kompakt.offsetHeight, start: narrow.matches ? absTop(kompaktText) + kompaktText.offsetHeight - kopf : absTop(kompakt) - kopf * .2 } : null,
      chapters: chapters.map((c) => c ? { top: absTop(c), bottom: absTop(c) + c.offsetHeight } : null),
      schritte: schritte.map((li) => absTop(li) + li.offsetHeight / 2),
      austritt: austritt ? { top: absTop(austritt), h: austritt.offsetHeight } : null,
      erlebnis: erlebnis ? { top: absTop(erlebnis), bottom: absTop(erlebnis) + erlebnis.offsetHeight } : null,
      raum: raum ? { top: absTop(raum), bottom: absTop(raum) + raum.offsetHeight } : null,
      bogen: bogen ? absTop(bogen) : 0,
      finale: finale ? absTop(finale) : 0,
      weg: onepager && flaeche ? Math.max(0, onepager.scrollHeight - flaeche.clientHeight) : 0,
    };
    if (dock && !dock.classList.contains("is-angedockt")) setVar(dock, "--dock-h", nav.offsetHeight + "px");
    if (objekt) setVar(page, "--objekt-h", objekt.offsetHeight + "px");
    measureBook();
    setFocusRect();
  };

  /* ---------- Auftakt: Zettel, Lichtreflex, aus dem Papier wird die erste Website ---------- */
  let intro = 1, introStart = 0;
  const paintHero = (p) => {
    if (!papier) return;
    const fold = ease(span(p, .3, .62));
    const lift = ease(span(p, .05, .5));
    const site = ease(span(p, .66, .94));
    // Der Reflex läuft beim Laden einmal und danach mit dem Scrollen entlang der Schrift.
    const run = Math.max(span(p, .06, .44), intro < 1 ? intro : 0);
    const reflexOn = run > 0 && run < 1 ? Math.sin(Math.PI * run) : 0;
    setVar(papier, "--falte", lerp(-15, 0, fold).toFixed(2) + "deg");
    setVar(papier, "--kipp", lerp(lerp(24, 4, fold), 0, site).toFixed(2) + "deg");
    setVar(papier, "--dreh", lerp(lerp(-7, -1.5, fold), 0, site).toFixed(2) + "deg");
    setVar(papier, "--schwebe", (-18 * lift + 10 * site).toFixed(1) + "px");
    setVar(papier, "--groesse", (lerp(1, 1.1, fold) + .14 * site).toFixed(3));
    setVar(papier, "--papierton", (1 - fold * .8).toFixed(3));
    setVar(papier, "--reflex", lerp(80, -1000, run).toFixed(1));
    setVar(papier, "--reflex-sicht", reflexOn.toFixed(3));
    const kante = span(p, .52, .72);
    setVar(papier, "--kante-strich", (kante * 1000).toFixed(1));
    setVar(papier, "--kante-sicht", (Math.min(1, kante * 3) * (1 - site)).toFixed(3));
    setVar(papier, "--site-schnitt", ((1 - site) * 100).toFixed(2) + "%");
    setVar(papier, "--site-sicht", Math.min(1, site * 1.6).toFixed(3));
  };
  const clearHero = () => {
    if (!papier) return;
    for (const v of ["--falte", "--kipp", "--dreh", "--schwebe", "--groesse", "--papierton", "--reflex", "--reflex-sicht", "--kante-strich", "--kante-sicht", "--site-schnitt", "--site-sicht"]) papier.style.removeProperty(v);
  };

  /* ---------- Kapitelnavigation ---------- */
  let docked = null, current = "";
  const paintDock = (y) => {
    if (!dock) return;
    const mitte = y + M.vh * .5;
    const want = y + M.kopf > M.dock + 8 && M.raum && mitte < M.raum.bottom;
    if (want !== docked) {
      if (want) setVar(dock, "--dock-h", nav.offsetHeight + "px");
      docked = want;
      dock.classList.toggle("is-angedockt", want);
      root.classList.toggle("hs-angedockt", want);
    }
    let active = "";
    M.chapters.forEach((c, i) => { if (c && mitte >= c.top && mitte < c.bottom) active = chapters[i].id; });
    if (active !== current) {
      current = active;
      for (const link of navLinks) {
        if (link.hash === "#" + active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
    if (navLine) {
      const link = navLinks.find((l) => l.hash === "#" + active);
      if (link && docked) {
        setVar(navLine, "--linie-x", link.offsetLeft + 14 + "px");
        setVar(navLine, "--linie-b", Math.max(0, link.offsetWidth - 28) + "px");
        navLine.style.opacity = "1";
      } else navLine.style.opacity = "0";
    }
  };

  /* ---------- Kompakt: Desktop/Mobil und die Seite, die mitscrollt ---------- */
  const umschalter = $(".hs-umschalter");
  if (umschalter && fenster) {
    umschalter.hidden = false;
    for (const b of all("button", umschalter)) b.addEventListener("click", () => {
      fenster.dataset.format = b.dataset.format;
      for (const o of all("button", umschalter)) o.setAttribute("aria-pressed", String(o === b));
      requestAnimationFrame(() => { measure(); queue(); });
      setTimeout(() => { measure(); queue(); }, 300);
    });
  }
  const kompaktP = (y) => M.kompakt ? span(y, M.kompakt.start, M.kompakt.top + M.kompakt.h - M.vh) : 0;
  const paintKompakt = (y) => {
    if (!onepager) return;
    if (!motion()) { onepager.style.removeProperty("--onepager-weg"); return; }
    const p = ease(span(kompaktP(y), .08, .92));
    setVar(onepager, "--onepager-weg", (p * M.weg).toFixed(1) + "px");
  };
  // Die Navigation der Beispielseite bewegt die Hauptseite so, dass der Abschnitt im Fenster erscheint.
  for (const link of all(".sa-nav a")) link.addEventListener("click", (e) => {
    const target = document.getElementById(link.hash.slice(1));
    if (!target || !motion() || !M.kompakt) return;
    e.preventDefault();
    const off = clamp(target.offsetTop / (M.weg || 1));
    // Umkehrung von paintKompakt: gewünschter Fortschritt -> Scrollposition
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ease(m) < off) lo = m; else hi = m; }
    const p = .08 + lo * .84;
    const a = M.kompakt.start, b = M.kompakt.top + M.kompakt.h - M.vh;
    scrollTo({ top: a + p * (b - a), behavior: reduce.matches ? "instant" : "smooth" });
  });

  /* ---------- Präsenz: das Musterbuch ---------- */
  const reiter = $(".hs-reiter");
  const tabs = reiter ? all("[role=tab]", reiter) : [];
  const seiten = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  const buchSeiten = $(".hs-buch__seiten");
  let aktiv = 0;
  function measureBook() {
    if (!buchSeiten || !seiten.length) return;
    const h = Math.max(...seiten.map((s) => s.offsetHeight));
    if (h > 0) setVar(buchSeiten, "--buch-h", h + "px");
  }
  const hideTimers = new Map();
  const selectTab = (i, focus = false) => {
    if (i === aktiv && seiten[i]?.classList.contains("is-vorne")) { if (focus) tabs[i].focus(); return; }
    const prev = aktiv;
    aktiv = i;
    tabs.forEach((t, k) => {
      t.setAttribute("aria-selected", String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    const backwards = i < prev;
    seiten.forEach((s, k) => {
      clearTimeout(hideTimers.get(s));
      if (k === i) {
        s.hidden = false;
        if (backwards && motion()) {
          // Zurückblättern: die Seite kommt von der Falz zurück.
          s.style.transition = "none";
          s.className = s.className.replace(/\bis-(vorne|weg|hinten)\b/g, "").trim() + " is-weg";
          void s.offsetWidth;
          s.style.transition = "";
        }
        s.classList.remove("is-weg", "is-hinten");
        s.classList.add("is-vorne");
      } else if (k === prev && !backwards && motion()) {
        s.classList.remove("is-vorne", "is-hinten");
        s.classList.add("is-weg");
        hideTimers.set(s, setTimeout(() => { s.hidden = true; s.classList.remove("is-weg"); s.classList.add("is-hinten"); }, 820));
      } else {
        s.classList.remove("is-vorne", "is-weg");
        s.classList.add("is-hinten");
        if (k === prev && motion()) hideTimers.set(s, setTimeout(() => { s.hidden = true; }, 820));
        else s.hidden = true;
      }
    });
    if (reiter) reiter.closest(".hs-buch").dataset.aktiv = seiten[i]?.dataset.seite || "";
    if (focus) tabs[i].focus();
  };
  if (reiter && seiten.every(Boolean)) {
    reiter.hidden = false;
    seiten.forEach((s, k) => { s.tabIndex = 0; s.classList.add(k === 0 ? "is-vorne" : "is-hinten"); s.hidden = k !== 0; });
    tabs.forEach((t, k) => {
      t.addEventListener("click", () => selectTab(k));
      t.addEventListener("keydown", (e) => {
        const n = tabs.length;
        const map = { ArrowRight: (k + 1) % n, ArrowLeft: (k - 1 + n) % n, Home: 0, End: n - 1 };
        if (!(e.key in map)) return;
        e.preventDefault();
        selectTab(map[e.key], true);
      });
    });
  }

  /* ---------- Gemeinsame Bühne: Dynamik, Austritt, 3D-Erlebnis ---------- */
  const modus = $(".hs-modus");
  const wiederholen = $(".hs-wiederholen");
  const tipp = $(".hs-tipp");
  const steuerung = $(".hs-steuerung");
  const status = $(".hs-status");
  const regler = $(".hs-regler input");
  const original = $(".hs-original");
  let still = false, stage = null, ring = null, stageFailed = false, loading = false;
  let replayRun = null, touched = false;

  const ruhig = () => !motion() || still || stageFailed;
  const syncRaum = () => {
    if (!raum) return;
    // Ohne Bewegung (Wunsch, Pause, Systemeinstellung oder ohne WebGL) zeigt Dynamik das ruhige Bild.
    raum.classList.toggle("is-still", ruhig());
    raum.classList.toggle("is-ruhig", ruhig());
    if (wiederholen) wiederholen.hidden = ruhig();
    if (modus) modus.hidden = !!stageFailed || !motion();
  };
  if (modus) {
    for (const b of all("button", modus)) b.addEventListener("click", () => {
      const keepEl = document.getElementById("dynamik");
      const before = keepEl.getBoundingClientRect().top;
      still = b.dataset.modus === "still";
      for (const o of all("button", modus)) o.setAttribute("aria-pressed", String(o === b));
      syncRaum();
      measure();
      scrollTo({ top: scrollY + keepEl.getBoundingClientRect().top - before, behavior: "instant" });
      queue();
    });
  }

  // Zeitachse aus der Scrollposition: 0–1 Dynamik, 1–2 Austritt, 2–3 Erlebnis, 3–4 Ausklang
  const lesezeile = (y) => narrow.matches ? y + (M.kopf + M.vh * .56 + M.vh) / 2 : y + M.vh * .5;
  const timeline = (y) => {
    if (!M.raum) return 2;
    if (ruhig()) return 2;
    const z = lesezeile(y);
    const [c1, c2, c3] = M.schritte.length === 3 ? M.schritte : [M.raum.top, M.raum.top + M.vh, M.raum.top + 2 * M.vh];
    const a = M.austritt, e = M.erlebnis;
    const pts = [
      [c1 - M.vh * .55, 0], [c1, .3], [c2, .62], [c3, .95],
      [a.top, 1], [e.top + M.vh * .1, 2], [e.bottom - M.vh * .5, 3], [M.raum.bottom + M.vh * .15, 4],
    ];
    if (z <= pts[0][0]) return 0;
    for (let i = 1; i < pts.length; i++) {
      if (z <= pts[i][0]) {
        const [x0, t0] = pts[i - 1], [x1, t1] = pts[i];
        return lerp(t0, t1, x1 > x0 ? (z - x0) / (x1 - x0) : 1);
      }
    }
    return 4;
  };

  // Bildfläche des Rings: breit rechts oberhalb der Bedienung, schmal die ganze Bühne.
  let focusKey = "";
  function setFocusRect() {
    if (!stage || !buehneFlaeche) return;
    const w = buehneFlaeche.clientWidth, h = buehneFlaeche.clientHeight;
    let f;
    if (narrow.matches) f = { x: w * .04, y: h * .04, w: w * .92, h: h * .92 };
    else {
      const top = M.kopf + 8;
      // Die Bedienung steht unten rechts; liegt sie (noch) höher, weicht der Ring nach oben aus.
      const r = objekt ? objekt.getBoundingClientRect() : null;
      const unten = r && r.top < h && r.bottom > 0 ? r.top - 20 : h - 40;
      f = { x: w * .42, y: top, w: w * .56, h: Math.max(220, unten - top) };
    }
    const key = [f.x, f.y, f.w, f.h].map(Math.round).join();
    if (key !== focusKey) { focusKey = key; stage.setFocus(f); }
  }

  const say = (text) => { if (status) { status.textContent = ""; requestAnimationFrame(() => { status.textContent = text; }); } };
  const hideTip = () => { touched = true; if (tipp) tipp.hidden = true; };
  const ANSICHT = { vorne: "Ansicht von vorne: Stein und Zarge.", seite: "Ansicht von der Seite: Zarge, Galerie und Band.", innenseite: "Innenseite: die Gravur zeigt dieselbe Handschrift wie der Zettel.", start: "Ansicht zurückgesetzt." };
  const METALL = { kupfer: "Kupfer", gelbgold: "Gelbgold", silber: "Silber" };

  const failStage = () => {
    stageFailed = true;
    if (raum) { raum.classList.add("is-ohne-webgl"); raum.dataset.buehne = "ohne-webgl"; }
    if (steuerung) steuerung.hidden = true;
    if (tipp) tipp.hidden = true;
    try { stage?.dispose(); } catch { /* bereits weg */ }
    stage = null;
    syncRaum();
    measure();
    queue();
  };

  const readPaths = () => {
    const el = document.getElementById("hs-schrift");
    const d = el.getAttribute("d");
    const paths = d.split(/(?=M )/).map((s) => s.trim()).filter(Boolean);
    let box = [60, 30, 960, 300];
    try { const b = el.getBBox(); if (b.width > 0) box = [b.x, b.y, b.width, b.height]; } catch { /* Rückfall */ }
    return { d, paths, box };
  };

  const loadStage = async () => {
    if (loading || stage || stageFailed || !buehneFlaeche) return;
    loading = true;
    buehne.classList.add("is-poster");
    try {
      ring = await import(new URL("handschrift-ring.js?v=handschrift-1", scriptUrl).href);
      if (!ring.supported()) throw new Error("webgl");
      const { paths, box } = readPaths();
      stage = await ring.createStage(buehneFlaeche, {
        paths, box, stroke: 17, T: timeline(scrollY), reduced: !motion(),
        input: buehne,
        onInteract: () => { hideTip(); if (replayRun) replayRun = null; },
        onFrame: syncRegler,
        onFail: failStage,
      });
      if (steuerung) steuerung.hidden = false;
      measure();
      stage.setTimeline(timeline(scrollY));
      buehne.classList.add("is-bereit");
      raum.dataset.buehne = "bereit";
      buehne.classList.remove("is-poster");
      queue();
    } catch {
      failStage();
    } finally { loading = false; }
  };

  // Bühne erst kurz vor dem Kapitel laden.
  if (raum && buehneFlaeche) {
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); loadStage(); } }, { rootMargin: "150% 0px" });
      io.observe(raum);
    } else loadStage();
  }

  /* Bedienelemente */
  const norm = (a) => ((a % 360) + 540) % 360 - 180;
  let reglerWert = 0;
  function syncRegler() {
    if (!regler || !stage || document.activeElement === regler) return;
    const t = Math.round(norm(stage.state().theta - 76));
    if (t !== reglerWert) { reglerWert = t; regler.value = String(t); regler.setAttribute("aria-valuetext", t + " Grad"); }
  }
  if (regler) regler.addEventListener("input", () => {
    if (!stage) return;
    const v = +regler.value;
    stage.rotateBy(v - reglerWert);
    reglerWert = v;
    regler.setAttribute("aria-valuetext", v + " Grad");
    hideTip();
  });
  for (const b of all("[data-ansicht]")) b.addEventListener("click", () => {
    if (!stage) return;
    const name = b.dataset.ansicht;
    hideTip();
    if (name === "start") stage.view("start"); else stage.view(name);
    if (name === "innenseite") setTimeout(() => stage?.glow(), motion() ? 700 : 0);
    say(ANSICHT[name] || "");
  });
  for (const b of all("[data-zoom]")) b.addEventListener("click", () => {
    if (!stage) return;
    hideTip();
    stage.zoomBy(+b.dataset.zoom > 0 ? 1.2 : 1 / 1.2);
    say(+b.dataset.zoom > 0 ? "Näher heran." : "Weiter weg.");
  });
  // Material: native Radios (Pfeiltasten kommen vom Browser)
  for (const input of all(".hs-metalle input")) input.addEventListener("change", () => {
    if (!input.checked) return;
    hideTip();
    stage?.material(input.value);
    if (raum) raum.dataset.material = input.value;
    say("Material: " + METALL[input.value] + ".");
  });
  if (original) original.addEventListener("click", () => {
    if (!stage) return;
    stage.restore();
    raum.dataset.gravur = "original";
    original.hidden = true;
    stage.view("innenseite");
    say("Die ursprüngliche Gravur „Für dich.“ ist wiederhergestellt.");
    $(".hs-zeichnen-oeffnen")?.focus();
  });

  /* ---------- Eigenes Zeichen: bleibt im Arbeitsspeicher, wird nirgends gespeichert oder gesendet ---------- */
  const dialog = $("#hs-zeichnen");
  const oeffnen = $(".hs-zeichnen-oeffnen");
  const tafel = dialog ? $(".hs-zeichnen__flaeche", dialog) : null;
  if (dialog && oeffnen && tafel && typeof dialog.showModal === "function") {
    const ctx = tafel.getContext("2d");
    const ok = $("[data-aktion=uebertragen]", dialog);
    let items = [], stroke = null, opener = null;
    // Vorlagen im Koordinatensystem der Zeichenfläche (900 × 300)
    const VORLAGEN = {
      herz: ["M 450 262 C 380 214 300 168 304 104 C 308 58 366 40 404 62 C 428 76 442 98 450 120 C 458 98 472 76 496 62 C 534 40 592 58 596 104 C 600 168 520 214 450 262"],
      stern: ["M 450 36 C 458 112 476 136 556 150 C 476 164 458 188 450 264 C 442 188 424 164 344 150 C 424 136 442 112 450 36"],
    };
    const fitOriginal = () => {
      const { paths, box } = readPaths();
      const [bx, by, bw, bh] = box;
      const s = Math.min(820 / bw, 250 / bh), ox = (900 - bw * s) / 2, oy = (300 - bh * s) / 2;
      return paths.map((d) => {
        let i = 0;
        return d.replace(/-?\d*\.?\d+(?:e-?\d+)?/g, (n) => {
          const v = +n, even = i++ % 2 === 0;
          return (even ? (v - bx) * s + ox : (v - by) * s + oy).toFixed(1);
        });
      });
    };
    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, tafel.width, tafel.height);
      ctx.strokeStyle = "#2a2230"; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const it of items) for (const d of it) ctx.stroke(new Path2D(d));
      if (stroke && stroke.length) ctx.stroke(new Path2D(toD(stroke)));
      ok.disabled = items.length === 0;
    };
    const toD = (pts) => {
      if (pts.length === 1) return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} L ${(pts[0][0] + .5).toFixed(1)} ${pts[0][1].toFixed(1)}`;
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        // Quadratische Glättung über Mittelpunkte, als kubische Kurve geschrieben
        const [px, py] = i === 1 ? pts[0] : [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2];
        const c1x = px + (2 / 3) * (pts[i][0] - px), c1y = py + (2 / 3) * (pts[i][1] - py);
        const c2x = mx + (2 / 3) * (pts[i][0] - mx), c2y = my + (2 / 3) * (pts[i][1] - my);
        d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
      }
      const l = pts[pts.length - 1];
      d += ` L ${l[0].toFixed(1)} ${l[1].toFixed(1)}`;
      return d;
    };
    const point = (e) => {
      const r = tafel.getBoundingClientRect();
      return [clamp((e.clientX - r.left) * tafel.width / r.width, 0, tafel.width), clamp((e.clientY - r.top) * tafel.height / r.height, 0, tafel.height)];
    };
    tafel.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      tafel.setPointerCapture(e.pointerId);
      stroke = [point(e)];
      draw();
    });
    tafel.addEventListener("pointermove", (e) => {
      if (!stroke) return;
      const p = point(e), l = stroke[stroke.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 3) return;
      stroke.push(p);
      draw();
    });
    const finish = () => {
      if (!stroke) return;
      items.push([toD(stroke)]);
      stroke = null;
      draw();
    };
    tafel.addEventListener("pointerup", finish);
    tafel.addEventListener("pointercancel", finish);
    const clear = () => { items = []; stroke = null; draw(); };
    const close = () => { clear(); dialog.close(); (opener || oeffnen).focus(); };
    oeffnen.addEventListener("click", () => {
      opener = oeffnen;
      clear();
      dialog.showModal();
    });
    dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    for (const b of all("[data-vorlage]", dialog)) b.addEventListener("click", () => {
      items = [b.dataset.vorlage === "original" ? fitOriginal() : VORLAGEN[b.dataset.vorlage].slice()];
      draw();
    });
    for (const b of all("[data-aktion]", dialog)) b.addEventListener("click", () => {
      const a = b.dataset.aktion;
      if (a === "zurueck") { items.pop(); draw(); }
      else if (a === "neu") clear();
      else if (a === "abbrechen") close();
      else if (a === "uebertragen" && items.length && stage) {
        const paths = items.flat();
        const nums = paths.join(" ").match(/-?\d*\.?\d+/g).map(Number);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i + 1 < nums.length; i += 2) { x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i]); y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1]); }
        // Das Zeichen füllt die Innenseite fast ganz aus; winzige Punkte werden nicht riesig aufgeblasen.
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const bw = Math.max(x1 - x0, 160) * .84, bh = Math.max(y1 - y0, 60) * .84;
        // Strichstärke wie beim Original (etwa 20 px in der 2048 × 468 großen Gravurfläche)
        const scale = Math.min(2048 * .74 / bw, 468 * .74 / bh);
        stage.engrave(paths, [cx - bw / 2, cy - bh / 2, bw, bh], clamp(20 / scale, 4, 30));
        raum.dataset.gravur = "eigen";
        clear();
        dialog.close();
        if (original) original.hidden = false;
        stage.view("innenseite");
        setTimeout(() => stage?.glow(), motion() ? 760 : 0);
        hideTip();
        say("Dein Zeichen ist jetzt auf der Innenseite des Rings eingraviert. Es wird nirgends gespeichert.");
        (original || oeffnen).focus();
      }
    });
  } else if (oeffnen) oeffnen.hidden = true;

  /* ---------- Entscheidungshilfe und Schlussbild: Kupferlinie ---------- */
  const paintLines = (y) => {
    if (bogen) {
      const p = motion() ? ease(span(y + M.vh, M.bogen + 40, M.bogen + M.vh * .45)) : 1;
      setVar(bogen, "--bogen", ((1 - p) * 460).toFixed(1));
      setVar(bogen, "--bogen-stern", span(p, .8, 1).toFixed(3));
    }
    if (finaleLinie) {
      const p = motion() ? ease(span(y + M.vh, M.finale + M.vh * .2, M.finale + M.vh * .75)) : 1;
      setVar(finaleLinie, "--linie", p.toFixed(3));
    }
  };

  /* ---------- Ein Bild pro Scrollschritt ---------- */
  let frame = 0;
  const paint = () => {
    frame = 0;
    const y = scrollY;
    const now = performance.now();
    if (intro < 1) { intro = motion() ? clamp((now - introStart) / 2400) : 1; if (intro < 1) queue(); }
    if (hero && motion() && M.hero) paintHero(span(y, M.hero.top, M.hero.top + M.hero.h - M.vh));
    paintDock(y);
    paintKompakt(y);
    paintLines(y);
    if (pauseBtn && !reduce.matches) {
      // Schmal: der Schalter sitzt oben rechts und erscheint nur über Zettel und Ring, nie über Lesetext.
      const mitte = y + M.vh * .5;
      const imAuftakt = M.hero && y < M.hero.top + M.hero.h - M.vh * .6;
      const imRaum = M.raum && mitte > M.raum.top && mitte < M.raum.bottom;
      pauseBtn.hidden = narrow.matches ? !(imAuftakt || imRaum) : !M.raum || mitte > M.raum.bottom;
    }
    if (stage) {
      let T = timeline(y);
      if (replayRun) {
        const t = clamp((now - replayRun.start) / replayRun.dur);
        if (Math.abs(y - replayRun.y) > 60 || !motion()) replayRun = null;
        else { T = lerp(0, replayRun.to, ease(t)); if (t < 1) queue(); else replayRun = null; }
      }
      stage.setTimeline(T);
      if (T > 1.6) setFocusRect();
      const st = stage.state();
      if (tipp) tipp.hidden = touched || !st.interactive;
    }
  };
  function queue() { if (!frame) frame = requestAnimationFrame(paint); }
  if (wiederholen) wiederholen.addEventListener("click", () => {
    if (!stage || ruhig()) return;
    replayRun = { start: performance.now(), dur: 4200, y: scrollY, to: Math.min(1, timeline(scrollY)) || 1 };
    queue();
  });

  /* ---------- Pause und reduzierte Bewegung ---------- */
  const anchorEl = () => {
    // Das oberste sichtbare Kapitel bleibt beim Umschalten an seiner Stelle.
    const candidates = [hero, kompakt, $("#praesenz"), $("#dynamik"), erlebnis, $("#entscheidung"), $("#monatlich")].filter(Boolean);
    return candidates.find((el) => el.getBoundingClientRect().bottom > M.kopf + 20) || candidates[0];
  };
  const applyMotion = (keep = true) => {
    const el = keep ? anchorEl() : null;
    const before = el ? el.getBoundingClientRect().top : 0;
    const frac = el && el.offsetHeight ? clamp((M.kopf - before) / el.offsetHeight) : 0;
    root.classList.toggle("hs-bewegt", motion());
    if (pauseBtn) {
      pauseBtn.hidden = reduce.matches;
      pauseBtn.setAttribute("aria-pressed", String(paused));
      $(".hs-pause__text", pauseBtn).textContent = paused ? "Bewegung fortsetzen" : "Bewegung pausieren";
    }
    if (!motion()) { clearHero(); intro = 1; }
    stage?.setReduced(!motion());
    stage?.setPaused(paused);
    if (!motion()) replayRun = null;
    syncRaum();
    measure();
    if (el) {
      const target = scrollY + el.getBoundingClientRect().top - M.kopf + frac * el.offsetHeight;
      scrollTo({ top: Math.max(0, target), behavior: "instant" });
      measure();
    }
    queue();
  };
  if (pauseBtn) pauseBtn.addEventListener("click", () => { paused = !paused; applyMotion(); });
  reduce.addEventListener("change", () => applyMotion());

  /* ---------- Sprungmarken, auch alte ---------- */
  const legacy = {
    fundament: "core", auftritt: "service", wirkung: "focus",
    "umfang-fundament": "umfang-core", "umfang-auftritt": "umfang-service", "umfang-wirkung": "umfang-focus",
    betreuung: "monatlich", umfang: "monatlich", kundenportal: "monatlich", kosten: "monatlich",
    "kapitel-kompakt": "kompakt", "kapitel-praesenz": "praesenz", "kapitel-dynamik": "dynamik", "kapitel-3d": "erlebnis-3d",
    "offer-preview": "pakete", "dynamik-demo": "dynamik", "immersive-3d": "erlebnis-3d",
  };
  const readHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } };
  const followHash = () => {
    const hash = readHash();
    const id = Object.hasOwn(legacy, hash) ? legacy[hash] : hash;
    const target = id && document.getElementById(id);
    if (!target) return;
    const plan = planButtons.find(({ key, panel }) => id === key || target === panel);
    if (plan) setPlan(plan.key);
    if (target instanceof HTMLDetailsElement) target.open = true;
    const reveal = () => {
      if (readHash() !== hash) return;
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      scrollTo({ top: scrollY + target.getBoundingClientRect().top - margin, behavior: "instant" });
    };
    // Die bewegte Fassung verändert Höhen; die Sprungmarke wird danach nachgeführt.
    reveal();
    requestAnimationFrame(reveal);
    setTimeout(reveal, 240);
  };

  /* ---------- Start ---------- */
  applyMotion(false);
  if (motion() && scrollY < 40) { intro = 0; introStart = performance.now() + 500; }
  addEventListener("scroll", queue, { passive: true });
  let resizeFrame = 0;
  const remeasure = () => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(() => { measure(); queue(); }); };
  addEventListener("resize", remeasure, { passive: true });
  if ("ResizeObserver" in window) { const ro = new ResizeObserver(remeasure); ro.observe(page); if (objekt) ro.observe(objekt); }
  page.addEventListener("toggle", remeasure, true);
  page.addEventListener("load", remeasure, true);
  narrow.addEventListener("change", remeasure);
  document.fonts?.ready.then(remeasure);
  addEventListener("pageshow", (e) => { if (e.persisted) { measure(); queue(); stage?.invalidate(); } });
  addEventListener("hashchange", followHash);
  if (location.hash) { followHash(); document.fonts?.ready.then(followHash); }
  queue();
})();
