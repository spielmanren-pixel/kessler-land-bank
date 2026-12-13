#!/bin/bash
# Starts the game on a Mac (called by "Start Game (Mac).command").
# First start without Node.js: downloads the official Node.js into the "runtime" folder.
# Then checks for a newer version of the game (server/update.js) and starts it.
cd "$(dirname "$0")/.." || exit 1
NODE_VERSION=v26.15.0
SUM_arm64=6de622de10ad1bd66a25d6d5d9cef09aafc9b9985a79e83dfa0d52f0c93be406
SUM_x64=4cb7bb2d4757f21159359588d340a77df31c6055af4948e0891de910474f7f06

done_fail() {
  echo ""; echo "  $1"; echo ""
  read -r -p "  Press Return to close this window. " _
  exit 1
}

find_node() {
  if [ -x runtime/node/bin/node ]; then echo "$PWD/runtime/node/bin/node"; return; fi
  for n in "$(command -v node 2>/dev/null)" /opt/homebrew/bin/node /usr/local/bin/node; do
    if [ -n "$n" ] && [ -x "$n" ] && [ "$("$n" -p 'process.versions.node.split(".")[0]' 2>/dev/null)" -ge 18 ] 2>/dev/null; then echo "$n"; return; fi
  done
}

NODE="$(find_node)"
if [ -z "$NODE" ]; then
  if [ "$(uname -m)" = "arm64" ]; then ARCH=arm64; SUM=$SUM_arm64; else ARCH=x64; SUM=$SUM_x64; fi
  NAME="node-$NODE_VERSION-darwin-$ARCH"
  echo ""
  echo "  First start: downloading Node.js, which the game needs (about 50 MB)."
  echo "  This happens only once. Please keep this window open."
  mkdir -p runtime && rm -rf runtime/unpack && mkdir runtime/unpack
  if ! curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/$NAME.tar.gz" -o "runtime/$NAME.tar.gz"; then
    done_fail "Node.js could not be downloaded. Check the internet connection and try again, or see README.md, \"Installing Node.js\"."
  fi
  if [ "$(shasum -a 256 "runtime/$NAME.tar.gz" | cut -d' ' -f1)" != "$SUM" ]; then
    rm -f "runtime/$NAME.tar.gz"; done_fail "The Node.js download was damaged. Please try again."
  fi
  tar -xzf "runtime/$NAME.tar.gz" -C runtime/unpack && mv "runtime/unpack/$NAME" runtime/node
  rm -rf runtime/unpack "runtime/$NAME.tar.gz"
  NODE="$(find_node)"
  [ -z "$NODE" ] && done_fail "Node.js could not be set up. Please see README.md, \"Installing Node.js\"."
  echo "  Done."
fi

"$NODE" server/update.js
"$NODE" server/main.js
status=$?
if [ "$status" -eq 3 ]; then sleep 3; exit 0; fi
echo ""
echo "  The game has stopped. You can close this window."
