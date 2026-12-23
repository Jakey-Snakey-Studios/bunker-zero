#!/bin/sh
# One graphics test at a time, and only on a cool card: sh tools/qa/cool.sh <command...>
# START (default 76) is the highest temperature to start at, STOP (85) kills the test, WAIT (540 s) is the longest wait, GAP (45 s) leaves the card free for other sessions afterwards.
# Another session's lock (*-gpu.lock in Temp) is waited for; ours exists only while the test runs. A lock older than 15 minutes is ignored, never deleted.
D="$(cygpath -u "$LOCALAPPDATA")/Temp"; ME="$D/bunker-zero-gpu.lock"
t() { nvidia-smi --query-gpu=temperature.gpu --format=csv,noheader | tr -d ' \r'; }
m() { nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits | tr -d ' \r'; }
# Port 8790 listening means Jacob is playing Snakey Quest on this card: wait (a listening check only, a request would keep that server alive).
playing() { netstat -ano -p tcp 2>/dev/null | grep -q ":8790 .*LISTENING"; }
busy() { playing || [ -n "$(find "$D" -maxdepth 1 -name '*-gpu.lock' -mmin -15 2>/dev/null | head -1)" ]; }
n=0; until ! busy && [ "$(t)" -le "${START:-76}" ] && mkdir "$ME" 2>/dev/null; do n=$((n+5)); [ $n -gt "${WAIT:-540}" ] && { echo "NOT RUN: card busy or $(t) C after ${WAIT:-540} s"; exit 3; }; sleep 5; done
trap 'rmdir "$ME" 2>/dev/null' EXIT INT TERM
echo "start $(t) C, $(m) MB, waited $n s"; "$@" & p=$!; hot=0; pk=0
while kill -0 $p 2>/dev/null; do k=$(t); [ "$k" -gt $pk ] && pk=$k; if [ "$k" -ge "${STOP:-85}" ] || [ "$(m)" -gt 6500 ]; then hot=$((hot+1)); [ $hot -ge 2 ] && { echo "STOPPED at $k C, $(m) MB"; kill $p; wait $p 2>/dev/null; exit 4; }; else hot=0; fi; playing && { echo "STOPPED: Jacob started playing"; kill $p; wait $p 2>/dev/null; exit 5; }; sleep 1; done
wait $p; r=$?; echo "end $(t) C, peak $pk C"; rmdir "$ME" 2>/dev/null; sleep "${GAP:-45}"; exit $r
