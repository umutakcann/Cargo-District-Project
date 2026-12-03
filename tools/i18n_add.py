#!/usr/bin/env python3
"""Geliştirici aracı: tr.ts ve en.ts sözlüklerine anahtar ekler/günceller.
Kullanım: python3 tools/i18n_add.py dosya.json   (JSON: {"anahtar": ["Türkçe", "English"], ...})"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
K = json.load(open(sys.argv[1], encoding='utf8'))
def esc(s): return s.replace('\\', '\\\\').replace("'", "\\'")
for idx, f in [(0, 'src/i18n/tr.ts'), (1, 'src/i18n/en.ts')]:
    p = ROOT / f; s = p.read_text(encoding='utf8')
    end = s.rindex('\n};')
    for k, v in K.items():
        line = f"  '{k}': '{esc(v[idx])}',"
        pat = re.compile(r"^  '" + re.escape(k) + r"': .*,$", re.M)
        if pat.search(s): s = pat.sub(lambda m: line, s, count=1)
        else:
            end = s.rindex('\n};'); s = s[:end] + '\n' + line + s[end:]
    p.write_text(s, encoding='utf8')
print(len(K), 'anahtar')
