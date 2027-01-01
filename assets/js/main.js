/* bräuer.digital – Seitenlogik (ohne Abhängigkeiten, CSP-konform: keine Inline-Skripte nötig)
   Schnellkontakt-Leiste: Nummern in CONFIG. Leer lassen = Leiste bleibt aus.
   Format: phone "+4915112345678", whatsapp "4915112345678" (ohne + und Leerzeichen) */
const CONFIG = { phone: "+491639272999", whatsapp: "491639272999", email: "beatrice@braeuer.digital" };

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* Jahreszahl im Footer */
const year = $("#year");
if (year) year.textContent = new Date().getFullYear();

/* Schnellkontakt-Leiste */
let quick = null;
if (CONFIG.phone || CONFIG.whatsapp) {
  quick = document.createElement("div");
  quick.className = "quick";
  if (CONFIG.phone) quick.innerHTML += `<a href="tel:${CONFIG.phone}">Anrufen</a>`;
  if (CONFIG.whatsapp) quick.innerHTML += `<a href="https://wa.me/${CONFIG.whatsapp}" rel="noopener noreferrer" target="_blank">WhatsApp</a>`;
  document.body.append(quick);
}

/* Header-Hintergrund, Schnellkontakt und Wasserzeichen-Parallax beim Scrollen */
const header = $(".site-header");
const mark = $(".mark");
let ticking = false;
const update = (parallax = true) => {
  ticking = false;
  // Layout zuerst lesen, dann schreiben (vermeidet erzwungene Reflows)
  const top = parallax && mark && !reducedMotion.matches ? mark.parentElement.getBoundingClientRect().top : null;
  header.classList.toggle("scrolled", scrollY > 40);
  if (quick) quick.classList.toggle("on", scrollY > 500);
  if (top !== null) mark.style.transform = `translateY(calc(-50% + ${(-top * 0.06).toFixed(1)}px))`;
};
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => update()); } }, { passive: true });
// Beim Laden kein Layout-Lesen (Parallax erst beim ersten Scrollen) – hält den Seitenaufbau frei
update(false);

/* Mobiles Menü */
const btn = $(".menu-btn");
const nav = $("#nav");
const isOpen = () => btn.getAttribute("aria-expanded") === "true";
const setMenu = (open) => {
  nav.classList.toggle("open", open);
  btn.setAttribute("aria-expanded", open);
  btn.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
  document.body.style.overflow = open ? "hidden" : "";
};
btn.addEventListener("click", () => setMenu(!isOpen()));
$$("#nav a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isOpen()) { setMenu(false); btn.focus(); }
});
/* Beim Wechsel auf Desktop-Breite ein offenes Menü schließen (sonst bleibt Scrollen gesperrt) */
matchMedia("(min-width: 821px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

/* Einblend-Animationen */
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); }
}), { threshold: 0.15 });
$$(".rv").forEach((el) => io.observe(el));

/* Aufklappbare Inhalte (<details>): Sprungziel wie #umfang-auftritt automatisch öffnen */
const openTarget = () => {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (target instanceof HTMLDetailsElement) target.open = true;
};
addEventListener("hashchange", openTarget);
openTarget();

/* Kontaktformular: Anfrage aus der Leistungsseite vorbelegen (kontakt.html?paket=auftritt).
   Nur feste Werte, der Parameter selbst wird nie in die Seite geschrieben. */
const PAKETE = {
  kompakt: "das Website-Angebot Kompakt", praesenz: "das Website-Angebot Präsenz", dynamik: "das Website-Angebot Dynamik", "3d": "das Website-Angebot 3D-Erlebnis",
  core: "das Monatsangebot Core", service: "das Monatsangebot Service", focus: "das Monatsangebot Focus",
  selbst: "die eigene Bereitstellung meiner Website (Quellcode und Hilfe bei der Einrichtung)", website: "eine neue Website",
};
// Ältere Links (vor 12/2026) weiter gültig
Object.assign(PAKETE, { fundament: PAKETE.core, auftritt: PAKETE.service, wirkung: PAKETE.focus });
const message = $("#message");
const paketKey = new URLSearchParams(location.search).get("paket");
const paket = paketKey && Object.hasOwn(PAKETE, paketKey) ? PAKETE[paketKey] : null;
if (message && paket && !message.value) message.value = `Ich interessiere mich für ${paket}.\n\n`;

/* Explizite Übergabe aus der Projektnotiz: nur tab-lokal, einmalig, maximal 15 Minuten.
   Keine freie Eingabe in URL, Netzwerk, HTML oder Analytics. */
if (message) {
  const wantsNote = new URLSearchParams(location.search).get("notiz") === "1";
  try {
    const raw = sessionStorage.getItem("bd-project-note-v1");
    sessionStorage.removeItem("bd-project-note-v1");
    const data = raw && JSON.parse(raw);
    if (wantsNote && !message.value && data && typeof data.note === "string" && data.note.length <= 6000 &&
        Number.isFinite(data.at) && Date.now() >= data.at && Date.now() - data.at < 15 * 60 * 1000) {
      message.value = data.note;
    }
  } catch { /* Kein Zugriff auf lokalen Speicher: reguläre Kontaktseite bleibt nutzbar. */ }
  if(wantsNote) {
    const clean = new URL(location.href);
    clean.searchParams.delete("notiz");
    history.replaceState(null, "", clean.pathname + clean.search + clean.hash);
  }
}


/* Kontaktformular: bereitet nur eine E-Mail im eigenen Mailprogramm vor, es werden keine Daten übertragen */
const form = $("#contact-form");
if (form) form.querySelector("button[type=submit]").disabled = false;
if (form) form.addEventListener("submit", (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const body = `${d.get("message")}\n\n${d.get("name")}\n${d.get("email")}`;
  location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent("Anfrage über braeuer.digital")}&body=${encodeURIComponent(body)}`;
});
