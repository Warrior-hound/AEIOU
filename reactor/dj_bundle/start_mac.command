#!/bin/bash
# aeiou reactor on a DJ's MAC: hears the music through BlackHole and serves the show over the network.
cd "$(dirname "$0")/reactor"
echo; echo "Type this Mac's address into the show:  ...index.html?try=classic&reactor=1&rxhost=$(ipconfig getifaddr en0 || ipconfig getifaddr en1)"
echo "(If macOS asks: allow incoming connections, and allow Terminal to use the microphone - that is how it hears BlackHole.)"; echo
while true; do ../.venv/bin/python -m reactor.server --host 0.0.0.0 -v; echo "[reactor stopped - restarting in 2 s; press Ctrl+C twice to stop]"; sleep 2; done
