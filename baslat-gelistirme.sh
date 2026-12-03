#!/usr/bin/env bash
# macOS / Linux: çift tıklama yerine Terminal'de ./baslat-gelistirme.sh
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js bulunamadı: https://nodejs.org (22 LTS)"; exit 1; }
[ -d node_modules ] || npm ci || exit 1
echo "Oyun geliştirme modunda açılıyor; dosya kaydedince tarayıcı yenilenir. Kapatmak için Ctrl+C."
npm run dev -- --open "/?debug=1"
