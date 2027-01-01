#!/usr/bin/env bash
# Publica en Cloudflare Pages el último commit (no los cambios sin guardar).
# Requiere haber iniciado sesión una vez: npx wrangler login
# Uso: bash deploy/publicar-cloudflare.sh
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

git archive HEAD index.html 404.html senales-transito.html privacidad.html 'simulacro-*.html' favicon.ico ads.txt manifest.webmanifest robots.txt sitemap.xml sw.js css js assets | tar -x -C "$OUT"
git archive HEAD:deploy/cloudflare | tar -x -C "$OUT"

npx --yes wrangler pages deploy "$OUT" --project-name examen-brevete --branch main \
  --commit-hash "$(git rev-parse HEAD)" --commit-message "$(git log -1 --format=%s)"
