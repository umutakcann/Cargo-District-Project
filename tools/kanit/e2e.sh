#!/bin/bash
# kullanım: e2e.sh paket [html]
export PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-0/-home-user/d7eaf7c8-fd67-551a-96ae-f419a4e0563a/scratchpad/pwb
cd /home/user/work/extracted
H=${2:-dist-single/index.html}
timeout 1500 python3 tests/e2e/$1.py /home/user/work/shots/e2e_$1_$(basename $(dirname $(dirname $H))) --html $H > /tmp/claude-0/-home-user/d7eaf7c8-fd67-551a-96ae-f419a4e0563a/scratchpad/$1_$(basename $(dirname $(dirname $H))).log 2>&1
echo "exit $?" >> /tmp/claude-0/-home-user/d7eaf7c8-fd67-551a-96ae-f419a4e0563a/scratchpad/$1_$(basename $(dirname $(dirname $H))).log
