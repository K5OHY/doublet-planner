#!/bin/sh
# Joins the sources into one self-contained page: dist/index.html
cd "$(dirname "$0")"
mkdir -p dist
{ cat src/head.html src/body.html; echo '<script>'
  for f in core tuner wire wires; do sed '/module.exports/d' src/$f.js; done
  cat src/app.js; echo '</script>'; } > dist/index.html
echo "built dist/index.html"
