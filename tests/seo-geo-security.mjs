import {readFileSync,readdirSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("..",import.meta.url));
const read=f=>readFileSync(root+f,"utf8");
let pass=0,fail=0;
const check=(condition,label)=>{if(condition){pass++;console.log("OK",label)}else{fail++;console.error("FEHLER",label)}};
const plain=s=>s.replace(/<script[\s\S]*?<\/script>/g,"").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim().toLowerCase();
const L=read("leistungen.html"),t=plain(L),ld=JSON.parse(L.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const canonical="https://braeuer.digital/leistungen.html";
const graph=ld["@graph"];
const cases=[
 ["Wer bietet das Webdesign an?",["beatrice bräuer","bräuer.digital"]],
 ["Wo arbeitet der Anbieter?",["bad schussenried","oberschwaben","deutschlandweit"]],
 ["Welche vier Pakete?",["kompakt","präsenz","dynamik","3d-erlebnis"]],
 ["Kompakt: Umfang?",["bis zu sechs inhaltsabschnitte","eine gebündelte korrekturrunde"]],
 ["Präsenz: Umfang?",["bis zu sechs inhaltsseiten","navigation","anfrageformular","zwei gebündelte korrekturrunden"]],
 ["Dynamik: Zahl der Interaktionen?",["bis zu drei individuell geplante animationen oder interaktionen","normale hover-effekte zählen nicht"]],
 ["3D: Modell?",["von dir geliefertes 3d-modell","statischer alternative","modellierung, weitere szenen"]],
 ["Individuelle Website?",["dein individuelles projekt","ohne vorauswahl"]],
 ["Kosten: einmalig?",["website-erstellung kalkuliere ich einmalig und individuell"]],
 ["Core?",["core","27 €","nur hosting","keine inhaltsänderungen und keine manuelle pflege"]],
 ["Service?",["service","73 €","bis zu 30 minuten","mit hosting"]],
 ["Focus?",["focus","137 €","insgesamt bis zu 75 minuten","kein zusätzliches 30-minuten-kontingent"]],
 ["Zeiten?",["abstimmung und analyse zählen zum zeitbudget","nicht in den folgemonat übertragen"]],
 ["Fremdkosten?",["externe domain- oder anbietergebühren sind nicht automatisch enthalten"]],
 ["Selbst bereitstellen?",["quellcode","kein hosting-paket"]],
 ["Buchung/Integration?",["buchungssysteme und die anbindung bestehender dienste klären wir separat"]],
 ["Kontakt?",["separaten kontaktseite","anfrage ist unverbindlich"]],
 ["Notiz?",["nichts wird automatisch verschickt","mit projektnotiz zur kontaktseite"]],
 ["Gemeinsamer Leistungsumfang?",["konzeption","responsives design","seo-grundlagen","funktionsprüfung und livegang"]],
 ["Was ist separat?",["komplette texterstellung","aufwendige bildbearbeitung","andere sonderfunktionen"]]
];
for(const [q,words] of cases)check(words.every(a=>t.includes(a)),"GEO Textbelege: "+q);
check(graph.some(n=>n["@type"]==="WebPage"&&n.url===canonical&&n.publisher["@id"]==="https://braeuer.digital/#organization"),"WebPage/Anbieter verknüpft");
check(graph.some(n=>n["@type"]==="BreadcrumbList"&&n.itemListElement.at(-1).item===canonical),"Breadcrumb korrekt");
check(!/AggregateRating|ReviewRating|reviewCount|ratingValue/.test(JSON.stringify(graph)),"keine erfundenen Bewertungsdaten");
const pages=["/","/leistungen.html","/ueber-mich.html","/kontakt.html","/impressum.html","/datenschutz.html"];
const sitemap=read("sitemap.xml");
for(const path of pages){
 const h=read(path==="/"?"index.html":path.slice(1)),url="https://braeuer.digital"+path;
 check(h.includes('rel="canonical" href="'+url+'"')&&sitemap.includes('<loc>'+url+'</loc>'),"Kanonik und Sitemap: "+path);
}
check(!/docs\/abnahme/.test(sitemap)&&/name="robots" content="noindex, nofollow"/.test(read("docs/abnahme/leistungen-3d.html")),"Abnahme nicht indexiert/verlinkt");
const conf=read("nginx/security-headers.conf"),nginx=read("nginx/default.conf"),docker=read("Dockerfile");
for(const v of ["default-src 'self'","script-src 'self'","style-src 'self'","font-src 'self'","connect-src 'self'","object-src 'none'","frame-ancestors 'none'","base-uri 'self'","form-action 'self'","X-Content-Type-Options","Referrer-Policy","Permissions-Policy","X-Frame-Options","Cross-Origin-Opener-Policy"])check(conf.includes(v),"Header: "+v);
check(!/unsafe-inline|unsafe-eval/.test(conf),"CSP ohne unsichere Ausnahmen");
check(nginx.includes('"noindex, nofollow"')&&nginx.includes("braeuer.digital"),"Indexierung nach Host begrenzt");
check(nginx.includes("$request_method !~ ^(GET|HEAD)$")&&nginx.includes("$request_method $uri $server_protocol"),"Statischer Server: nur GET/HEAD und keine Query-Parameter im Access-Log");
check(docker.includes("COPY --chown=root:root *.html robots.txt sitemap.xml favicon.png apple-touch-icon.png")&&!/COPY[^\n]* docs\//.test(docker),"Docker stellt nur öffentliche Dateien bereit");
for(const f of ["leistungen.html","kontakt.html"]){const h=read(f);check(!/\sstyle="|<script>(?!\s*$)|<style>/.test(h),"CSP-konforme Ressourcen: "+f)}
for(const f of ["assets/css/leistungen-2027.css","assets/js/leistungen-2027.js","assets/css/leistungen-noscript.css"]){check(existsSync(root+f),"lokale Ressource: "+f)}
const main=read("assets/js/main.js"),release=read("assets/js/leistungen-2027.js"),contact=read("kontakt.html");
check(main.includes('Object.hasOwn(PAKETE, paketKey)')&&main.includes('message.value = data.note')&&!/innerHTML\s*=\s*data\.note/.test(main),"Kontakt: erlaubte Auswahl, Notiz als Text");
check(main.includes('sessionStorage.removeItem("bd-project-note-v1")')&&main.includes('15 * 60 * 1000')&&release.includes("sessionStorage.setItem('bd-project-note-v1'"),"Tab-lokale einmalige Notiz mit Zeitprüfung");
check(contact.includes('method="post"')&&contact.includes('type="submit" disabled')&&contact.includes('mailto:'),"Kein GET mit Formulardaten bei deaktiviertem JS");
check(!/(?:fetch\(|sendBeacon\(|XMLHttpRequest\(|https?:\/\/)/.test(release),"Leistungsseiten-JS ohne ausgehende Datenübertragung");
check(read("datenschutz.html").includes("Session Storage")&&read("datenschutz.html").includes("einmaligen Übernahme"),"Datenschutzhinweis erklärt lokale Übergabe");
console.log(`Ergebnis: ${pass} bestanden, ${fail} fehlgeschlagen`);process.exit(fail?1:0);
