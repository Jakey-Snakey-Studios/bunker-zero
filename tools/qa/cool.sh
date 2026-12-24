#!/bin/sh
# Runs a test, then leaves the card free for a while: sh tools/qa/cool.sh <command...>
# The lock, the wait for a cool card and the 85 C stop live in tools/qa/card.mjs, inside the browser launch, so nothing can skip them. START, WAIT and LIMIT are read there.
"$@"; r=$?; sleep "${GAP:-45}"; exit $r
