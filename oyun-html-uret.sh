#!/usr/bin/env bash
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci || exit 1
npm run typecheck || { echo "Tür hatası var, HTML üretilmedi."; exit 1; }
npm run build:single || exit 1
[ -d ../Oyna ] && cp dist-single/index.html ../Oyna/cargo-district.html && echo "Oyna/cargo-district.html güncellendi."
echo "Hazır: dist-single/index.html"
