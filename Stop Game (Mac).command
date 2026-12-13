#!/bin/bash
# Stops the game.
cd "$(dirname "$0")" || exit 1
if [ -x runtime/node/bin/node ]; then export PATH="$PWD/runtime/node/bin:$PATH"; fi
if ! command -v node >/dev/null 2>&1; then
  for p in /opt/homebrew/bin /usr/local/bin; do
    if [ -x "$p/node" ]; then export PATH="$p:$PATH"; fi
  done
fi
node server/stop.js
sleep 2
