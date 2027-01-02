#!/usr/bin/env bash
# HTTP-Tests gegen den laufenden Website-Container.
# Nutzung: scripts/smoke-test.sh [BASIS-URL]      (Standard: http://localhost:8080)
# Benötigt nur bash, curl, grep, sed. Exit-Code 0 = alle Tests bestanden.
set -u
BASE="${1:-http://localhost:8080}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

ok()   { PASS=$((PASS+1)); printf '  \033[32mOK\033[0m   %s\n' "$1"; }
bad()  { FAIL=$((FAIL+1)); printf '  \033[31mFEHLER\033[0m %s\n' "$1"; }
# head_of PATH [curl-Optionen…] → Antwort-Header (kleingeschrieben, ohne CR)
head_of() { local p="$1"; shift; curl -s -o /dev/null -D - "$@" "$BASE$p" | tr -d '\r' | tr 'A-Z' 'a-z'; }
status_of() { local p="$1"; shift; curl -s -o /dev/null -w '%{http_code}' "$@" "$BASE$p"; }
expect_status() { local want="$1" p="$2"; shift 2; local got; got=$(status_of "$p" "$@");
  [ "$got" = "$want" ] && ok "$p → $want" || bad "$p → erwartet $want, erhalten $got"; }
expect_header() { local p="$1" re="$2"; shift 2; head_of "$p" "$@" | grep -Eq "$re" && ok "$p hat Header /$re/" || bad "$p fehlt Header /$re/"; }
expect_no_header() { local p="$1" re="$2"; shift 2; head_of "$p" "$@" | grep -Eq "$re" && bad "$p hat unerwünschten Header /$re/" || ok "$p ohne Header /$re/"; }

echo "== Health-Check ($BASE)"
expect_status 200 /health
[ "$(curl -s "$BASE/health")" = "ok" ] && ok "/health liefert 'ok'" || bad "/health Antworttext"

echo "== Seiten"
PAGES="/ /index.html /leistungen.html /ueber-mich.html /kontakt.html /impressum.html /datenschutz.html"
for p in $PAGES; do
  expect_status 200 "$p"
  expect_header "$p" '^content-type: text/html; charset=utf-8'
  expect_header "$p" '^cache-control: no-cache'
  expect_header "$p" "^content-security-policy: default-src 'self'"
  expect_header "$p" '^x-content-type-options: nosniff'
  expect_header "$p" '^x-frame-options: deny'
  expect_header "$p" '^referrer-policy: strict-origin-when-cross-origin'
  expect_header "$p" '^permissions-policy: '
done
expect_header / '^etag: '
expect_header / '^server: nginx$'
expect_no_header / '^strict-transport-security'

echo "== MIME-Types und Cache-Control"
check_type() { expect_header "$1" "^content-type: $2"; }
check_type /assets/css/style.css 'text/css'
check_type /assets/js/main.js '(application|text)/javascript'
check_type /assets/img/hero.webp 'image/webp'
check_type /assets/img/og-image.jpg 'image/jpeg'
check_type /assets/fonts/Inter-Regular.woff 'font/woff'
check_type /assets/fonts/Inter-Regular.woff2 'font/woff2'
# 3D-Demo wird per import() nachgeladen und steht nicht im HTML
expect_status 200 /assets/js/atelier-model.js
check_type /assets/js/atelier-model.js '(application|text)/javascript'
expect_status 200 /assets/css/leistungen-2027.css
check_type /assets/css/leistungen-2027.css 'text/css'
expect_status 200 /assets/js/leistungen-2027.js
check_type /assets/js/leistungen-2027.js '(application|text)/javascript'
expect_status 200 /assets/img/leistungen-3d/monogramm.webp
check_type /assets/img/leistungen-3d/monogramm.webp 'image/webp'
expect_status 200 /assets/img/leistungen-3d/seide-780.webp
check_type /assets/img/leistungen-3d/seide-780.webp 'image/webp'
expect_status 404 /docs/abnahme/leistungen-3d.html

check_type /favicon.png 'image/png'
check_type /apple-touch-icon.png 'image/png'
check_type /robots.txt 'text/plain'
check_type /sitemap.xml '(text|application)/xml'
expect_header /assets/css/style.css '^cache-control: public, max-age=86400'
expect_header /assets/js/main.js '^cache-control: public, max-age=86400'
expect_header /assets/img/hero.webp '^cache-control: public, max-age=2592000'
expect_header /assets/fonts/Inter-Regular.woff '^cache-control: public, max-age=31536000, immutable'
expect_header /assets/fonts/Inter-Regular.woff2 '^cache-control: public, max-age=31536000, immutable'
expect_header /robots.txt '^cache-control: public, max-age=3600'
expect_header /assets/css/style.css "^content-security-policy: "
expect_header /health '^cache-control: no-store'

echo "== Komprimierung (über Proxy)"
expect_header /assets/css/style.css '^content-encoding: gzip' -H 'Accept-Encoding: gzip' -H 'Via: 1.1 proxy'
expect_header / '^content-encoding: gzip' -H 'Accept-Encoding: gzip' -H 'Via: 1.1 proxy'
expect_no_header /assets/img/hero.webp '^content-encoding: gzip' -H 'Accept-Encoding: gzip'

echo "== 404 und gesperrte Pfade"
for p in /gibt-es-nicht /gibt-es-nicht.html /assets/ /assets/img/ /assets/fonts/fehlt.woff \
         /.git/config /.env /.gitignore /.dockerignore /Dockerfile /README.md /DEPLOYMENT.md \
         /nginx/default.conf /package.json /CNAME /.nojekyll /scripts/smoke-test.sh \
         /etc/passwd /../etc/passwd /404.html; do
  expect_status 404 "$p"
done
expect_header /gibt-es-nicht '^content-type: text/html'
curl -s "$BASE/gibt-es-nicht" | grep -q 'Diese Seite gibt es nicht' && ok "404-Seite hat eigenen Inhalt" || bad "404-Seite Inhalt"
expect_header /gibt-es-nicht "^content-security-policy: "
expect_status 405 / -X POST
expect_status 405 /kontakt.html -X PUT

echo "== Weiterleitungen"
expect_redirect() { local p="$1" loc="$2"; shift 2; local h; h=$(head_of "$p" "$@");
  if echo "$h" | grep -Eq '^http/[0-9.]+ 301' && echo "$h" | grep -qx "location: $loc"; then ok "$p → 301 $loc"; else bad "$p → erwartet 301 $loc"; fi; }
expect_redirect /kontakt /kontakt.html
expect_redirect /leistungen /leistungen.html
expect_redirect /ueber-mich /ueber-mich.html
expect_redirect /ueber-mich/ /ueber-mich.html
expect_redirect /pages/contact/ /kontakt.html
expect_redirect /pages/leistungen/ /leistungen.html
expect_redirect /pages/ablauf/ /leistungen.html
expect_redirect /pages/uber-mich/ /ueber-mich.html
expect_redirect /kontakt.html https://braeuer.digital/kontakt.html -H 'Host: www.braeuer.digital'
expect_redirect / https://braeuer.digital/ -H 'Host: xn--bruer-hra.digital'
expect_redirect / https://braeuer.digital/ -H 'Host: www.xn--bruer-hra.digital'

echo "== Indexierungsschutz"
expect_no_header / '^x-robots-tag' -H 'Host: braeuer.digital'
expect_no_header /leistungen.html '^x-robots-tag' -H 'Host: braeuer.digital'
expect_header / '^x-robots-tag: noindex, nofollow' -H 'Host: braeuer-digital.sliplane.app'
expect_header / '^x-robots-tag: noindex, nofollow' -H 'Host: localhost'
expect_status 200 / -H 'Host: braeuer.digital'
expect_status 200 / -H 'Host: braeuer-digital.sliplane.app'

echo "== Interne Links und Assets (aus allen HTML-Dateien)"
# externe Ziele (https:, mailto:, tel:) ausnehmen, Anker und Query entfernen
LINKS=$(cd "$ROOT" && grep -hoE '(href|src)="[^"]+"' ./*.html | sed -E 's/^(href|src)="//; s/"$//' \
  | grep -v ':' | sed -E 's/[?#].*$//' | grep -v '^$' | sort -u)
for l in $LINKS; do
  case "$l" in /*) p="$l" ;; *) p="/$l" ;; esac
  expect_status 200 "$p"
done
# Bildvarianten aus srcset-Attributen
SRCSET=$(cd "$ROOT" && grep -hoE 'srcset="[^"]+"' ./*.html | sed -E 's/^srcset="//; s/"$//' | tr ',' '\n' \
  | awk '{print $1}' | grep -v '^$' | sort -u)
for l in $SRCSET; do
  case "$l" in /*) p="$l" ;; *) p="/$l" ;; esac
  expect_status 200 "$p"
done
for f in $(cd "$ROOT" && grep -hoE '<loc>[^<]+' sitemap.xml | sed 's#<loc>https://braeuer.digital##'); do
  expect_status 200 "$f"
done

echo
echo "Ergebnis: $PASS bestanden, $FAIL fehlgeschlagen"
[ "$FAIL" -eq 0 ]
