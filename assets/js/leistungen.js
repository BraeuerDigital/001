/* Atelier: upgrade server-readable offers independently of the optional WebGL viewer. */
(() => {
  const page = document.querySelector(".atelier");
  if (!page) return;
  const $ = (s, root = page) => root.querySelector(s);
  const all = (s, root = page) => [...root.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = $("#dynamik-demo");
  const motionTitle = $(".motion-story span"), motionStatus = $(".motion-status");
  const motionControls = $(".motion-controls"), motionButtons = all("[data-motion]");
  const motionLabels = { 1: "Orbit", 2: "Perspektive", 3: "Kern" };
  let viewer = null;
  let motionStep = "1";
  let manualMotion = false;
  const loadMotionFrames = () => {
    if (!motion) return;
    all("img[loading=lazy]", motion).forEach((image) => { image.loading = "eager"; });
  };
  const replay = (element) => {
    if (!element || reduce.matches) return;
    element.classList.remove("appear");
    requestAnimationFrame(() => { if (!element.hidden) element.classList.add("appear"); });
  };
  const setMotion = (step, announce = false) => {
    if (!motion || !motionTitle || !motionStatus || !Object.hasOwn(motionLabels, step)) return;
    if (step === motionStep && !announce) return;
    motionStep = step;
    motion.dataset.step = step;
    motionTitle.textContent = motionLabels[step];
    motionButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.motion === step)));
    if (announce) {
      motionStatus.textContent = "Perspektive: " + motionLabels[step];
      replay(motionTitle);
    }
  };
  if (motion && motionControls) {
    motionControls.hidden = false;
    for (const button of motionButtons) button.addEventListener("click", () => {
      loadMotionFrames();
      manualMotion = true;
      setMotion(button.dataset.motion, true);
    });
  }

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
    "kapitel-kompakt":"kompakt", "kapitel-praesenz":"praesenz", "kapitel-dynamik":"dynamik", "kapitel-3d":"erlebnis-3d",
    "offer-preview":"pakete",
  };
  const readHash = () => {
    try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; }
  };
  const followHash = () => {
    const hash = readHash();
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
  followHash();
  if (location.hash) document.fonts?.ready.then(followHash);

  const stage = $("#d3-stage"), start = $(".d3-start"), buttons = $(".d3-buttons"), status = $(".d3-status");
  if (stage && start && buttons && status) {
    const host = $(".atelier-canvas", stage);
    if (host) {
      start.hidden = false;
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
          host.querySelector("canvas")?.focus({preventScroll:true});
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
      hero.style.setProperty("--hero-scale", (1.02 + p * (mobile ? .23 : .28)).toFixed(3));
      hero.style.setProperty("--hero-y", Math.round(p * (mobile ? 54 : 38)) + "px");
      hero.style.setProperty("--hero-copy-offset", Math.round(-p * (mobile ? 23 : 26)) + "px");
      hero.style.setProperty("--orbit-drift", Math.round(-p * (mobile ? 76 : 70)) + "px");
      hero.style.setProperty("--orbit-tilt", (p * 12).toFixed(1) + "deg");
      hero.style.setProperty("--meteor-scroll-y", (-p * (mobile ? 88 : 72)).toFixed(1) + "px");
      hero.style.setProperty("--meteor-scroll-turn", (p * (mobile ? 16 : 12)).toFixed(1) + "deg");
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

  // The layout is readable before hydration. Motion follows real scrolling
  // in both directions; no wheel/touch interception or positioned scroll track.
  const flows = all("[data-flow]");
  const chapters = all(".chapter");
  const nav = all(".chapter-nav a");
  const near = new Set(flows);
  const clamp = (x) => Math.min(1, Math.max(0, x));
  let frame = 0, currentChapter = "";
  const paintFlow = () => {
    frame = 0;
    if (reduce.matches) return;
    const h = document.documentElement.clientHeight;
    const compact = innerWidth <= 760;
    const amplitude = compact ? 17 : 36;
    const boxes = [...near].map((el) => [el, el.getBoundingClientRect()]);
    const motionBox = !manualMotion && motion ? motion.getBoundingClientRect() : null;
    let active = "", closest = Infinity;
    for (const [el, box] of boxes) {
      const travel = clamp((h - box.top) / (h + box.height));
      const drift = (.5 - travel) * 2;
      el.style.setProperty("--flow-copy-y", (drift * amplitude).toFixed(2) + "px");
      el.style.setProperty("--flow-side-y", (-drift * amplitude * .38).toFixed(2) + "px");
      el.style.setProperty("--flow-img-y", (drift * amplitude * .62).toFixed(2) + "px");
      el.style.setProperty("--flow-beam", clamp(travel * 1.48 - .21).toFixed(3));
      if (el.classList.contains("finale-inner")) el.style.setProperty("--orbit-ring-turn", (drift * 9).toFixed(2) + "deg");
      if (chapters.includes(el) && box.bottom > 0 && box.top < h) {
        const d = Math.abs(box.top + box.height / 2 - h * .53);
        if (d < closest) {
          active = el.id;
          closest = d;
        }
      }
    }
    if (active !== currentChapter) {
      currentChapter = active;
      nav.forEach((link) => {
        if (link.hash === "#" + active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }
    if (motionBox && boxes.some(([el]) => el.id === "dynamik")) {
      loadMotionFrames();
      const progress = clamp((h * .82 - motionBox.top) / (h * .61 + motionBox.height * .25));
      const images = motion.querySelectorAll("img");
      const wanted = progress >= .66 ? 3 : progress >= .31 ? 2 : 1;
      const image = images[wanted - 1];
      if (wanted === 1 || (image?.complete && image.naturalWidth)) setMotion(String(wanted));
    }
  };
  const queueFlow = () => { if (!frame && !reduce.matches) frame = requestAnimationFrame(paintFlow); };
  if ("IntersectionObserver" in window) {
    near.clear();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) near.add(entry.target);
        else near.delete(entry.target);
      }
      queueFlow();
    }, {rootMargin:"180px 0px"});
    flows.forEach((el) => observer.observe(el));
  }
  window.addEventListener("scroll", queueFlow, {passive:true});
  window.addEventListener("resize", queueFlow, {passive:true});
  page.addEventListener("load", queueFlow, true);
  page.addEventListener("toggle", queueFlow, true);
  reduce.addEventListener("change", () => {
    if (reduce.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      nav.forEach((link) => link.removeAttribute("aria-current"));
      currentChapter = "";
      if (!manualMotion) setMotion("1");
    } else queueFlow();
  });
  queueFlow();
})();
