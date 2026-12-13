/* Leistungsseite: Angebotswahl mit gemeinsamer Vorschau, Dynamik-Demo, Immersive-3D-Demo, alte Sprungmarken.
   Ohne JavaScript bleibt alles lesbar; dieses Skript ergänzt nur die Bedienung. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");


  /* Organic sculpture: render only in view, respect reduced motion, retain static fallback. */
  const art = $("#brand-sculpture");
  const hero = art?.closest(".hero");
  if (hero && !reduced.matches && "IntersectionObserver" in window) {
    let model=null, loading=false, visible=false, frame=0, origin=0, mx=0, my=0;
    const animate=(now)=>{
      frame=0;
      if(!visible || document.hidden || !model || reduced.matches)return;
      if(!origin)origin=now;
      const t=(now-origin)/1000;
      const sc=Math.min(1,Math.max(0,-hero.getBoundingClientRect().top/hero.offsetHeight));
      model.pose(.20+Math.sin(t*.30)*.52+mx*.36+sc*.34,.10+my*.12+Math.sin(t*.27)*.04);
      frame=requestAnimationFrame(animate);
    };
    const resume=()=>{if(visible && model && !frame && !document.hidden && !reduced.matches)frame=requestAnimationFrame(animate);};
    const pause=()=>{cancelAnimationFrame(frame);frame=0;};
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(!visible){pause();return;}
      if(!loading && !model){
        loading=true;
        import("./brand-sculpture.js?v=20261214-ci1").then(m=>{
          if (reduced.matches) return;
          model=m.start(art);
          art.querySelector("canvas")?.addEventListener("webglcontextlost",()=>{pause();model?.destroy();model=null;art.classList.remove("is-rendered");},{once:true});
          art.classList.add("is-rendered");resume();
        }).catch(()=>{art.querySelector("canvas")?.remove();});
      }else resume();
    },{rootMargin:"50px"});
    observer.observe(art);
    hero.addEventListener("pointermove",e=>{
      if(e.pointerType!=="mouse")return;
      const r=hero.getBoundingClientRect();mx=(e.clientX-r.left)/r.width*2-1;my=(e.clientY-r.top)/r.height*2-1;
    },{passive:true});
    hero.addEventListener("pointerleave",()=>{mx=0;my=0;});
    document.addEventListener("visibilitychange",()=>document.hidden?pause():resume());
    reduced.addEventListener("change",()=>{if(reduced.matches){pause();model?.destroy();model=null;art.classList.remove("is-rendered");}});
  }
  /* Spatial website preview: a small pointer-controlled camera shift. */
  const spatial=$(".spatial-stage");
  if(spatial){
    spatial.addEventListener("pointermove",e=>{
      if(reduced.matches||e.pointerType!=="mouse")return;
      const r=spatial.getBoundingClientRect();
      spatial.style.setProperty("--tilt-x",(3-((e.clientY-r.top)/r.height-.5)*8)+"deg");
      spatial.style.setProperty("--tilt-y",(-8+((e.clientX-r.left)/r.width-.5)*14)+"deg");
    },{passive:true});
    spatial.addEventListener("pointerleave",()=>{spatial.style.removeProperty("--tilt-x");spatial.style.removeProperty("--tilt-y");});
  }


  /* Explicitly controlled exploded view. Never changes the selected offer. */
  const explode=$(".spatial-explode"), figure=$("#offer-preview");
  if(explode && figure){
    const setExploded=(on)=>{
      figure.classList.toggle("is-exploded",on);
      explode.setAttribute("aria-pressed",String(on));
      explode.setAttribute("aria-label",on?"Website-Ebenen zusammenführen":"Website-Ebenen auseinanderfalten");
      explode.firstChild.textContent=on?"Ebenen zusammenführen ":"Ebenen entdecken ";
    };
    explode.addEventListener("click",()=>setExploded(explode.getAttribute("aria-pressed")!=="true"));
    figure.addEventListener("keydown",e=>{if(e.key==="Escape" && explode.getAttribute("aria-pressed")==="true"){setExploded(false);explode.focus();}});
    $$(".offer-pick").forEach(button=>button.addEventListener("click",()=>setExploded(false)));
  }

  /* Glass transition and signature react to scroll; one frame per scroll event. */
  const glass=$(".brand-glass-transition"), signature=$(".brand-signature");
  if(glass || signature){
    let motionFrame=0;
    const update=()=>{
      motionFrame=0;
      if(reduced.matches)return;
      const progress=el=>Math.max(-1,Math.min(1,(innerHeight/2-el.getBoundingClientRect().top)/innerHeight*2));
      if(glass)glass.style.setProperty("--glass-shift",(progress(glass)*18).toFixed(2)+"px");
      if(signature)signature.style.setProperty("--signature-angle",(progress(signature)*15).toFixed(2)+"deg");
    };
    const request=()=>{if(!motionFrame&&!reduced.matches)motionFrame=requestAnimationFrame(update);};
    addEventListener("scroll",request,{passive:true});
    addEventListener("resize",request,{passive:true});
    reduced.addEventListener("change",()=>{if(reduced.matches){glass?.style.removeProperty("--glass-shift");signature?.style.removeProperty("--signature-angle");}else request();});
    request();
  }

  /* ---------- Alte Sprungmarken (Fundament/Auftritt/Wirkung …) auf die neuen Inhalte lenken ---------- */
  const ALIAS = {
    fundament: "core", auftritt: "service", wirkung: "focus",
    "umfang-fundament": "umfang-core", "umfang-auftritt": "umfang-service", "umfang-wirkung": "umfang-focus",
    betreuung: "monatlich", umfang: "monatlich", vergleich: "monatlich", kundenportal: "monatlich", kosten: "monatlich",
  };
  const followAlias = () => {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = Object.hasOwn(ALIAS, id) && document.getElementById(ALIAS[id]);
    if (!target) return;
    if (target instanceof HTMLDetailsElement) target.open = true;
    target.scrollIntoView({ block: "start", behavior: "instant" });
  };
  addEventListener("hashchange", followAlias);
  followAlias();
  // Schriften können nach dem Sprung noch nachladen und das Layout verschieben: Position einmal nachziehen
  if (location.hash) document.fonts.ready.then(() => requestAnimationFrame(followAlias));

  /* ---------- Website-Angebote: eine gemeinsame Vorschau ---------- */
  const preview = $("#offer-preview");
  const CAPTIONS = {
    kompakt: "<strong>Kompakt</strong> – ein Onepager mit bis zu sechs Abschnitten, durch die man scrollt.",
    praesenz: "<strong>Präsenz</strong> – bis zu sechs Seiten mit Navigation und Anfrageformular.",
    dynamik: "<strong>Dynamik</strong> – Präsenz plus bis zu drei geplante Animationen oder Interaktionen.",
    "erlebnis-3d": "<strong>3D-Erlebnis</strong> – eine Szene, in der Besucher dein Produkt drehen und heranzoomen.",
  };
  if (preview) {
    const caption = $(".pv-cap", preview);
    const picks = $$(".offer-pick");
    const select = (key, fromUser) => {
      if (!Object.hasOwn(CAPTIONS, key)) return;
      picks.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.offer === key)));
      preview.dataset.current = key;
      if (caption) caption.innerHTML = CAPTIONS[key];
      // Mobil liegt die Vorschau über der Liste: nach der Auswahl sichtbar machen
      if (fromUser && matchMedia("(max-width: 960px)").matches) {
        const r = preview.getBoundingClientRect();
        if (r.top < 70 || r.bottom > innerHeight) preview.scrollIntoView({ block: "start", behavior: reduced.matches ? "instant" : "smooth" });
      }
    };
    picks.forEach((b) => b.addEventListener("click", () => select(b.dataset.offer, true)));
  }

  /* ---------- Dynamik-Demo: Schritte selbst wählen oder abspielen ---------- */
  const dyn = $(".dyn-box");
  if (dyn) {
    const live = $(".dyn-live", dyn), text = $(".dyn-text", dyn), steps = $$(".dyn-steps button", dyn), play = $(".dyn-play", dyn);
    const TEXT = $$(".dyn-static li", dyn).map((li) => li.textContent.replace(li.querySelector("b").textContent, "").trim());
    let timer = 0;
    const show = (n) => {
      live.dataset.step = String(n);
      steps.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.step === n)));
      text.textContent = TEXT[n - 1];
    };
    const stop = () => { clearTimeout(timer); timer = 0; play.textContent = "Ablauf abspielen"; };
    steps.forEach((b) => b.addEventListener("click", () => { stop(); show(+b.dataset.step); }));
    play.addEventListener("click", () => {
      if (timer) return stop();
      play.textContent = "Anhalten";
      let n = 1; show(n);
      const next = () => { n += 1; if (n > 4) return stop(); show(n); timer = setTimeout(next, reduced.matches ? 1200 : 1700); };
      timer = setTimeout(next, reduced.matches ? 1200 : 1700);
    });
    // Beim Wechsel auf „Dynamik“ startet die Sequenz einmal von vorn – sichtbar, was sich ändert
    const modes = $$('input[name="dyn-mode"]', dyn);
    const sync = () => dyn.classList.toggle("is-dyn", $("#dyn-b").checked);
    modes.forEach((m) => m.addEventListener("change", () => { sync(); stop(); if ($("#dyn-b").checked) { show(1); requestAnimationFrame(() => play.click()); } }));
    sync();
  }

  /* ---------- Immersive 3D: lädt erst auf Wunsch, Standbild bleibt als Ersatz ---------- */
  const stage = $("#d3-stage");
  if (stage) {
    const startBtn = $(".d3-start", stage), spotsLayer = $(".d3-spots", stage), status = $(".d3-status");
    const detailBtns = $$(".d3-details button");
    const found = new Set();
    const LABEL = Object.fromEntries(detailBtns.map((b) => [b.dataset.spot, b.querySelector("b").textContent]));
    const dots = Object.fromEntries(detailBtns.map((b) => {
      const d = document.createElement("span"); d.className = "d3-spot"; d.dataset.spot = b.dataset.spot; spotsLayer.append(d);
      d.addEventListener("click", () => focusSpot(b.dataset.spot));
      return [b.dataset.spot, d];
    }));
    let api = null, loading = null, selected = null;

    const report = () => {
      status.textContent = found.size === detailBtns.length
        ? "Alle drei Details entdeckt – auch den Dimmer auf der Rückseite."
        : `${found.size} von ${detailBtns.length} Details entdeckt${found.has("dimmer") ? "" : " – dreh die Leuchte, hinten wartet noch etwas."}`;
    };
    const discover = (id) => {
      if (found.has(id)) return;
      found.add(id); detailBtns.find((b) => b.dataset.spot === id)?.classList.add("found"); report();
    };
    const onChange = ({ spots }) => {
      for (const s of spots) {
        const d = dots[s.id]; if (!d) continue;
        d.style.left = s.x + "%"; d.style.top = s.y + "%";
        d.classList.toggle("on", s.visible);
        if (s.visible) discover(s.id);
      }
    };
    const fail = (err) => {
      stage.classList.remove("is-loading", "is-live");
      startBtn.textContent = "3D nicht verfügbar";
      startBtn.disabled = true;
      status.textContent = "3D ist auf diesem Gerät nicht verfügbar. Das Standbild zeigt dieselben Details.";
      if (err) console.warn("3D-Demo:", err.message || err);
    };
    const load = () => {
      if (loading) return loading;
      stage.classList.add("is-loading");
      startBtn.textContent = "3D wird geladen …";
      loading = import("./demo3d.js?v=20261213-2").then((m) => {
        api = m.start(stage, { reducedMotion: reduced.matches, onChange });
        stage.classList.remove("is-loading"); stage.classList.add("is-live");
        stage.addEventListener("d3:lost", () => { api?.destroy(); api = null; fail(new Error("WebGL-Kontext verloren")); }, { once: true });
        report();
        return api;
      }).catch((e) => { fail(e); throw e; });
      return loading;
    };
    const run = (fn) => {
      if (!fn || startBtn.disabled) return;
      return api ? fn(api) : load().then(fn).catch(() => {});
    };
    const focusSpot = (id) => run((a) => {
      a.focus(id); discover(id); selected = id;
      detailBtns.forEach((b) => b.setAttribute("aria-current", String(b.dataset.spot === id)));
      Object.values(dots).forEach((d) => d.classList.toggle("sel", d.dataset.spot === id));
      status.textContent = `${LABEL[id]}: ${detailBtns.find((b) => b.dataset.spot === id).querySelector("span").textContent}`;
    });

    startBtn.addEventListener("click", () => load().then(() => stage.querySelector("canvas")?.focus({ preventScroll: true })).catch(() => {}));
    detailBtns.forEach((b) => b.addEventListener("click", () => focusSpot(b.dataset.spot)));
    const ACT = { left: (a) => a.turn(-45), right: (a) => a.turn(45), in: (a) => a.zoom(1 / 1.2), out: (a) => a.zoom(1.2), reset: (a) => a.reset() };
    $$(".d3-controls button").forEach((b) => b.addEventListener("click", () => run(ACT[b.dataset.act])));
    void selected;
  }
})();
