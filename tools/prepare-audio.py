#!/usr/bin/env python3
"""Kenney (CC0) ses dosyalarından oyun ses türevi üretir: mono, 22.050 Hz, 16 bit PCM, base64 (src/assets/audio/sfx.json).
Neden PCM: Ogg Vorbis eski iOS Safari'de çözülemiyor; MP3/AAC başta sessizlik ekler. Ham PCM her tarayıcıda
decodeAudioData olmadan doğrudan AudioBuffer'a yazılır (gecikme yok, biçim desteği sorunu yok).
Gerekli: ffmpeg. Kullanım: python3 tools/prepare-audio.py <kenney_klasörü>"""
import sys, subprocess, json, base64, hashlib, os
K = sys.argv[1]
CLIPS = {  # oyun adı: (paket içi yol, kazanç)
    'tap': ('kenney_interface-sounds/Audio/click_001.ogg', 0.9),
    'open': ('kenney_interface-sounds/Audio/maximize_002.ogg', 0.7),
    'confirm': ('kenney_interface-sounds/Audio/confirmation_001.ogg', 0.8),
    'error': ('kenney_interface-sounds/Audio/error_002.ogg', 0.8),
    'cash': ('kenney_interface-sounds/Audio/glass_002.ogg', 0.9),
    'build': ('kenney_interface-sounds/Audio/drop_003.ogg', 1.0),
    'drop': ('kenney_interface-sounds/Audio/drop_001.ogg', 0.7),
    'level': ('kenney_music-jingles/Audio/Steel jingles/jingles_STEEL07.ogg', 0.8),
}
RATE = 22050
out = {'rate': RATE, 'license': 'Kenney (kenney.nl) CC0 — docs/lisanslar/kenney', 'clips': {}}
for name, (rel, gain) in CLIPS.items():
    src = os.path.join(K, rel)
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(RATE), '-af', f'volume={gain}', '-f', 's16le', '-'], check=True, capture_output=True).stdout
    out['clips'][name] = {'source': rel, 'sha256': hashlib.sha256(open(src, 'rb').read()).hexdigest()[:16], 'samples': len(pcm) // 2, 'pcm': base64.b64encode(pcm).decode()}
os.makedirs('src/assets/audio', exist_ok=True)
json.dump(out, open('src/assets/audio/sfx.json', 'w'))
print({k: round(v['samples'] / RATE, 2) for k, v in out['clips'].items()}, os.path.getsize('src/assets/audio/sfx.json') // 1024, 'KB')
