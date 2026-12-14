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
  const motionCopy = { 1: "Orbit", 2: "Perspektive", 3: "Kern" };
  motionButtons.forEach((b) => b.addEventListener("click", () => {
    const step = b.dataset.motion;
    if (!motion || !motionTitle || !motionStatus || !Object.hasOwn(motionCopy, step)) return;
    motion.dataset.step = step;
    motionButtons.forEach((s) => s.setAttribute("aria-pressed", String(s === b)));
    motionTitle.textContent = motionCopy[step];
    motionStatus.textContent = "Perspektive: " + motionCopy[step];
    replay(motionTitle);
  }));

  // The unenhanced links jump to the full details; after hydration every card
  // is a native disclosure button, with one full-width panel at a time.
  const planCandidates = all("a[data-plan]").map((link) => ({
    link, key: link.dataset.plan, panel: document.getElementById("umfang-" + link.dataset.plan),
  }));
  const planButtons = planCandidates.every(({panel}) => panel) ? planCandidates.map(({link, key, panel}) => {
    const button = document.createElement("button");
    button.type = "button";
    for (const attr of ["class", "data-plan", "aria-labelledby", "aria-describedby"]) {
      button.setAttribute(attr, link.getAttribute(attr));
    }
    button.setAttribute("aria-controls", panel.id);
    button.append(...link.childNodes);
    link.replaceWith(button);
    return {key, button, panel};
  }) : [];
  const setPlan = (key = "", animate = false) => {
    for (const {key: name, button, panel} of planButtons) {
      const open = name === key;
      const changed = panel.hidden === open;
      button.setAttribute("aria-expanded", String(open));
      panel.hidden = !open;
      if (open && changed && animate) replay(panel);
      else if (!open) panel.classList.remove("appear");
    }
  };
  setPlan();
  for (const {key, button, panel} of planButtons) {
    button.addEventListener("click", () => setPlan(panel.hidden ? key : "", true));
    const escape = (event) => {
      if (event.key !== "Escape" || panel.hidden) return;
      setPlan();
      button.focus({preventScroll:true});
    };
    button.addEventListener("keydown", escape);
    panel.addEventListener("keydown", escape);
  }

  const legacy = {
    fundament:"core", auftritt:"service", wirkung:"focus",
    "umfang-fundament":"umfang-core", "umfang-auftritt":"umfang-service", "umfang-wirkung":"umfang-focus",
    betreuung:"monatlich", umfang:"monatlich", kundenportal:"monatlich", kosten:"monatlich",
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
    const plan = planButtons.find(({key, panel}) => id === key || target === panel);
    if (plan) setPlan(plan.key);
    if (target instanceof HTMLDetailsElement) target.open = true;
    if (id !== hash || hash === "immersive-3d" || hash === "dynamik-demo" || target instanceof HTMLDetailsElement || target === plan?.panel) {
      requestAnimationFrame(() => target.scrollIntoView({ block:"start", behavior:"instant" }));
    }
  };
  addEventListener("hashchange", followHash);
  all(".o-link, .story-link").forEach((a) => a.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !a.hash) return;
    if (a.hash === location.hash) {
      event.preventDefault();
      followHash();
      return;
    }
    // Reveal the chosen panel before native fragment navigation tries to scroll to it.
    if (a.hash === "#immersive-3d") select("erlebnis-3d", false);
    if (a.hash === "#dynamik-demo") select("dynamik", false);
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
          const { mountScene } = await import("./atelier-model.js?v=orbit-1");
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
  if (hero) {
    let visible = true, frame = 0;
    const clamp = (x) => Math.min(1, Math.max(0, x));
    const paint = () => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      const p = reduce.matches ? 0 : clamp(-rect.top / Math.max(1, rect.height * .77));
      const mobile = innerWidth <= 720;
      hero.style.setProperty("--hero-scale", (1.02 + p * (mobile ? .11 : .26)).toFixed(3));
      hero.style.setProperty("--hero-y", Math.round(p * (mobile ? 18 : 32)) + "px");
      hero.style.setProperty("--hero-copy-offset", Math.round(-p * (mobile ? 8 : 24)) + "px");
      hero.style.setProperty("--orbit-drift", Math.round(-p * (mobile ? 34 : 62)) + "px");
      hero.style.setProperty("--orbit-tilt", (p * 12).toFixed(1) + "deg");
    };
    const queue = () => { if (visible && !frame && !reduce.matches) frame = requestAnimationFrame(paint); };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) queue(); }, { rootMargin:"80px" }).observe(hero);
    }
    addEventListener("scroll", queue, { passive:true });
    addEventListener("resize", queue, { passive:true });
    reduce.addEventListener("change", () => { if (frame) cancelAnimationFrame(frame); paint(); });
    queue();
  }
})();

/* The scroll story never changes scroll position or controls the separately selectable demos. */
(() => {
  const film = document.querySelector("[data-scroll-story]");
  if (!film) return;
  const stage = film.querySelector(".story-stage");
  const inline = [...film.querySelectorAll(".story-inline")];
  const shots = [...film.querySelectorAll(".story-shot")];
  const steps = [...film.querySelectorAll(".story-step")];
  const label = film.querySelector(".story-frame-number");
  if (!stage || steps.length !== 4 || shots.length !== steps.length || inline.length !== steps.length || !label) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 981px) and (min-height: 680px)");
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => {const t = clamp(x); return t * t * (3 - 2 * t);};
  let frame = 0, near = true, active = -1;
  function paint() {
    frame = 0;
    if (reduced.matches || !near) return;
    const rects = steps.map((step) => step.getBoundingClientRect());
    const height = document.documentElement.clientHeight;
    const pace = height * (wide.matches ? .55 : .65);
    const stops = rects.map((rect) => rect.top + rect.height * .44);
    const edges = [stops[0] - rects[0].height / 2, stops[3] + rects[3].height / 2];
    let chapter = 0;
    for (let i = 1; i < stops.length; i++) {
      if (pace >= (stops[i - 1] + stops[i]) / 2) chapter = i;
    }
    const progress = clamp((pace - edges[0]) / (edges[1] - edges[0]));
    film.style.setProperty("--film-progress", progress.toFixed(3));
    if (chapter !== active) {
      active = chapter;
      film.dataset.chapter = steps[chapter].dataset.stepName;
      label.textContent = "0" + (chapter + 1) + " / 04";
    }
    rects.forEach((rect, i) => {
      const cursor = clamp((height * .87 - rect.top) / (rect.height + height * .38));
      const position = clamp((pace - rect.top) / Math.max(1, rect.height));
      const enter = i === 0 ? 1 : (pace - (stops[i - 1] * .64 + stops[i] * .36)) / Math.max(1, (stops[i] - stops[i - 1]) * .32);
      const photo = shots[i].firstElementChild;
      // An unloaded layer must never cover the prior shot.
      const loaded = photo.complete && photo.naturalWidth > 0;
      if (wide.matches) {
        shots[i].style.opacity = i === 0 ? "1" : String(loaded ? ease(enter) : 0);
        shots[i].style.setProperty("--shot-y", ((.5 - position) * 24).toFixed(1) + "px");
        shots[i].style.setProperty("--shot-zoom", (1.045 + position * .065).toFixed(3));
      } else {
        steps[i].style.setProperty("--inline-y", ((.5 - cursor) * 16).toFixed(1) + "px");
      }
      if (i === 0 && wide.matches) shots[i].style.setProperty("--ink-line", (.28 + position * .72).toFixed(3));
      if (i === 1 && wide.matches) shots[i].style.setProperty("--nav-y", ((.5 - position) * 22).toFixed(1) + "px");
      if (i === 2) {
        const act = wide.matches ? position : cursor;
        const motion = wide.matches ? shots[i] : steps[i];
        const projects = ease((act - .30) / .16);
        const material = ease((act - .57) / .19);
        motion.style.setProperty("--story-projects", projects.toFixed(3));
        motion.style.setProperty("--story-material", material.toFixed(3));
        motion.style.setProperty("--project-high", (projects * 128).toFixed(1) + "%");
        motion.style.setProperty("--project-low", (projects * 128 - 18).toFixed(1) + "%");
        motion.style.setProperty("--material-high", (material * 128).toFixed(1) + "%");
        motion.style.setProperty("--material-low", (material * 128 - 18).toFixed(1) + "%");
      }
      if (i === 3 && wide.matches) shots[i].style.setProperty("--scan-x", (-100 + position * 200).toFixed(1) + "%");
    });
  }
  function queue() {
    if (!frame && near && !reduced.matches) frame = requestAnimationFrame(paint);
  }
  function setup() {
    const sticky = wide.matches && !reduced.matches;
    stage.hidden = !sticky;
    inline.forEach((figure) => { figure.hidden = sticky; });
    if (reduced.matches) {
      film.removeAttribute("data-scroll");
      film.removeAttribute("data-chapter");
      active = -1;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    film.dataset.scroll = "active";
    queue();
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { near = entry.isIntersecting; if (near) queue(); }, { rootMargin: "200px" }).observe(film);
  }
  if ("ResizeObserver" in window) new ResizeObserver(queue).observe(film);
  film.addEventListener("load", queue, true);
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue, { passive: true });
  reduced.addEventListener("change", setup);
  wide.addEventListener("change", setup);
  setup();
})();
