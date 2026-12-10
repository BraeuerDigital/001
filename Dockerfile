# bräuer.digital – statische Website, ausgeliefert von nginx (ohne Root-Rechte)
#
# Basis: offizielles Image "nginx-unprivileged" von NGINX Inc.
#   - läuft als Benutzer "nginx" (UID 101), nicht als root
#   - Stable-Zweig 1.30, Alpine 3.24, Version fest gepinnt (reproduzierbar)
#   - Update: Tag hier anheben, lokal bzw. per CI testen, committen
FROM nginxinc/nginx-unprivileged:1.30.6-alpine3.24

# Server-Konfiguration (ersetzt die Standard-Site des Images)
COPY --chown=root:root nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --chown=root:root nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf

# Nur öffentliche Dateien – Allowlist, keine Doku, keine Konfiguration, kein .git
# Dateien gehören root und sind für nginx nur lesbar.
COPY --chown=root:root *.html robots.txt sitemap.xml favicon.png apple-touch-icon.png /usr/share/nginx/html/
COPY --chown=root:root assets/ /usr/share/nginx/html/assets/

EXPOSE 8080

# Container-interner Health-Check (Sliplane prüft zusätzlich selbst über /health)
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1

# Startbefehl und Benutzer kommen unverändert aus dem Basis-Image:
#   USER 101, CMD ["nginx", "-g", "daemon off;"]
