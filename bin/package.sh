#!/bin/sh
# Builds the Chrome Web Store upload: only the files the extension runs
# (manifest, background, loader, PNG icons, src/). No tests, docs or store assets.
set -e
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' manifest.json)
out="dist/page-sketch-$version.zip"
mkdir -p dist
rm -f "$out"
zip -qr "$out" manifest.json background.js content.js icons/*.png src -x '*.DS_Store'
echo "$out"
