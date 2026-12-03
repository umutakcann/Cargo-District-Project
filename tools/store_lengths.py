#!/usr/bin/env python3
"""Mağaza metinlerinin karakter/bayt sınırlarını doğrular. docs/store/STORE_CONTENT_v1.9.md içindeki
<!-- alan: anahtar max=N --> veya maxbytes=N işaretli bloklar kontrol edilir. Çıkış kodu: sınır aşımı varsa 1."""
import re, sys, pathlib
p = pathlib.Path(__file__).resolve().parents[1] / 'docs/store/STORE_CONTENT_v1.9.md'
text = p.read_text(encoding='utf8')
parts = re.split(r'<!-- alan: ([\w.]+) (max|maxbytes)=(\d+) -->\n', text)
bad = 0
rows = []
for i in range(1, len(parts), 4):
    key, kind, lim, body = parts[i], parts[i + 1], int(parts[i + 2]), parts[i + 3]
    body = re.split(r'\n\n<!-- alan:|\n<!-- alan:|\n---\n|\n### |\n## ', '\n' + body)[0].strip() if False else body
    # blok: bir sonraki işaret, başlık veya yatay çizgiye kadar
    m = re.split(r'\n(?:<!-- alan:|---|#{2,3} )', body)[0].strip()
    n = len(m.encode('utf8')) if kind == 'maxbytes' else len(m)
    ok = n <= lim
    bad += not ok
    rows.append(f"{'TAMAM' if ok else 'AŞIM '} {key:42s} {n:5d}/{lim} {'bayt' if kind == 'maxbytes' else 'karakter'}")
print('\n'.join(rows))
print(f"\n{len(rows)} alan, {bad} aşım")
sys.exit(1 if bad else 0)
