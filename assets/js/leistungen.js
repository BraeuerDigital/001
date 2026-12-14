/* Atelier: upgrade server-readable offers independently of the optional WebGL viewer. */
(() => {
  const page = document.querySelector(".atelier");
  if (!page) return;
  const $ = (s, root = page) => root.querySelector(s);
  const all = (s, root = page) => [...root.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const meta = {
    kompakt: ["Kompakt", "Eine Seite, ein klarer Weg.", "kompakt"],
    praesenz: ["Präsenz", "Mehrere Seiten, klar verknüpft.", "praesenz"],
    dynamik: ["Dynamik", "Inhalte, die sich beim Bedienen verändern.", "dynamik"],
    "erlebnis-3d": ["3D-Erlebnis", "Der Blickwinkel ändert, was du siehst.", "3d"],
  };
  const previews = all("[data-scene]"), picks = all(".offer-pick"), offer = $("#offer-preview");
  const caption = $(".pv-cap"), ask = $(".venue-cta"), motionControls = $(".motion-controls"), d3Controls = $(".d3-controls");
  const motion = $("#dynamik-demo"), motionTitle = $(".motion-story span"), motionStatus = $(".motion-status");
  let viewer = null;
  let current = "praesenz";
  const replay = (element) => {
    if (!element || reduce.matches) return;
    element.classList.remove("appear");
    requestAnimationFrame(() => { if (!element.hidden) element.classList.add("appear"); });
  };
  const select = (name, animate = true) => {
    if (!Object.hasOwn(meta, name) || !offer || !caption || !ask) return;
    current = name;
    offer.dataset.current = name;
    for (const b of picks) b.setAttribute("aria-pressed", String(b.dataset.offer === name));
    for (const panel of previews) {
      panel.hidden = panel.dataset.scene !== name;
      if (!panel.hidden) {
        // Fetch the selected stage's shots, including clipped motion frames,
        // without relying on viewport lazy-loading to detect each masked image.
        all("img[loading=lazy]", panel).forEach((image) => { image.loading = "eager"; });
        if (animate) replay(panel);
      }
    }
    if (motionControls) motionControls.hidden = name !== "dynamik";
    if (d3Controls) d3Controls.hidden = name !== "erlebnis-3d";
    if (name === "erlebnis-3d") viewer?.redraw();
    const [label, desc, slug] = meta[name];
    caption.firstElementChild.textContent = label;
    caption.lastElementChild.textContent = desc;
    ask.href = "kontakt.html?paket=" + slug + "#contact-form";
    ask.firstChild.textContent = label + " anfragen ";
  };
  picks.forEach((b) => b.addEventListener("click", () => select(b.dataset.offer)));
  const motionButtons = all("[data-motion]");
  const motionCopy = { 1: "Studio", 2: "Projekte", 3: "Material" };
  motionButtons.forEach((b) => b.addEventListener("click", () => {
    const step = b.dataset.motion;
    if (!motion || !motionTitle || !motionStatus || !Object.hasOwn(motionCopy, step)) return;
    motion.dataset.step = step;
    motionButtons.forEach((s) => s.setAttribute("aria-pressed", String(s === b)));
    motionTitle.textContent = motionCopy[step];
    motionStatus.textContent = "Perspektive: " + motionCopy[step];
    replay(motionTitle);
  }));

  const legacy = {
    fundament:"core", auftritt:"service", wirkung:"focus",
    "umfang-fundament":"umfang-core", "umfang-auftritt":"umfang-service", "umfang-wirkung":"umfang-focus",
    betreuung:"monatlich", umfang:"monatlich", vergleich:"monatlich", kundenportal:"monatlich", kosten:"monatlich",
  };
  const readHash = () => {
    try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; }
  };
  const followHash = () => {
    const hash = readHash();
    const sceneKey = hash === "immersive-3d" ? "erlebnis-3d" : hash === "dynamik-demo" ? "dynamik" : hash;
    if (Object.hasOwn(meta, sceneKey)) select(sceneKey, false);
    const id = Object.hasOwn(legacy, hash) ? legacy[hash] : hash;
    const target = id && document.getElementById(id);
    if (!target) return;
    if (target instanceof HTMLDetailsElement) target.open = true;
    if (id !== hash || hash === "immersive-3d" || hash === "dynamik-demo" || target instanceof HTMLDetailsElement) {
      requestAnimationFrame(() => target.scrollIntoView({ block:"start", behavior:"instant" }));
    }
  };
  addEventListener("hashchange", followHash);
  all(".o-link").forEach((a) => a.addEventListener("click", (event) => {
    if (a.hash && a.hash === location.hash) {
      event.preventDefault();
      followHash();
    }
  }));
  page.classList.add("ready");
  followHash();
  if (location.hash) document.fonts?.ready.then(followHash);

  const stage = $("#d3-stage"), start = $(".d3-start"), buttons = $(".d3-buttons"), status = $(".d3-status");
  if (stage && start && buttons && status) {
    const host = $(".atelier-canvas", stage);
    if (host) {
      let loading = false;
      const fallback = () => {
        viewer?.dispose();
        viewer = null;
        stage.classList.remove("is-live");
        buttons.hidden = true;
        start.hidden = false;
        start.disabled = false;
        start.textContent = "3D erneut versuchen";
        status.textContent = "Interaktives 3D ist auf diesem Gerät gerade nicht verfügbar. Die gerenderte Ansicht bleibt sichtbar.";
      };
      start.addEventListener("click", async () => {
        if (loading || viewer) return;
        loading = true;
        start.disabled = true;
        status.textContent = "3D-Szene wird geladen …";
        try {
          const { mountScene } = await import("./atelier-model.js?v=1");
          viewer = await mountScene(host, stage, fallback);
          stage.classList.add("is-live");
          start.hidden = true;
          buttons.hidden = false;
          status.textContent = "Ziehen zum Drehen. Plus und Minus ändern den Abstand.";
          if (current === "erlebnis-3d") host.querySelector("canvas")?.focus({preventScroll:true});
        } catch { fallback(); }
        finally { loading = false; }
      });
      all("[data-act]", buttons).forEach((button) => button.addEventListener("click", () => viewer?.act(button.dataset.act)));
    }
  }
  const hero = $(".atelier-hero");
  if (hero && "IntersectionObserver" in window) {
    let visible = false, frame = 0;
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { rootMargin:"80px" }).observe(hero);
    const drift = () => {
      if (!visible || frame || reduce.matches || innerWidth <= 720) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = Math.max(0, Math.min(20, -hero.getBoundingClientRect().top * .045));
        hero.style.setProperty("--camera-drift", y + "px");
      });
    };
    addEventListener("scroll", drift, { passive:true });
    reduce.addEventListener("change", () => { if (reduce.matches) hero.style.removeProperty("--camera-drift"); });
  }
})();
