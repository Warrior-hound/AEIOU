# aeiou reactor on the DJ's laptop

The show renders on your laptop; the reactor (beats, drops, levels) runs on the laptop that PLAYS the music, so it
hears the music with no delay. Only small event messages cross the network (a few ms; clocks are synced by ping).
Use a private network: a phone hotspot or your laptop's Windows hotspot, not crowded venue Wi-Fi.

Build/refresh this folder on the show laptop:  `reactor\.venv\Scripts\python reactor\dj_bundle\make_bundle.py D:\aeiou_dj`
(committed reactor code only + Windows packages). Copy the folder to the DJ laptop (USB stick / network share).
Never copy a `.venv` folder between machines - each laptop runs its own setup.

## DJ laptop = Windows
1. Install **Python 3.12** from python.org (tick "Add python.exe to PATH").
2. Double-click `setup_windows.bat` (offline, ~1 min).
3. Double-click `start_windows.bat`. It prints the laptop's address (IPv4). If the firewall asks: allow on private networks.
   It listens to the laptop's default output (loopback), so whatever the DJ software plays is heard.

## DJ laptop = Mac
1. Install **Python 3.12** from python.org and **BlackHole 2ch** (free: existential.audio/blackhole).
2. Audio MIDI Setup -> "+" -> Create Multi-Output Device: tick the DJ's normal output FIRST, then BlackHole 2ch, and
   tick "Drift Correction" for BlackHole. Choose this Multi-Output Device as the output in the DJ software (or as the
   Mac's sound output). The DJ hears everything as before; BlackHole gets a copy for the reactor.
   Caution: if the DJ software sends master + cue to a controller's own sound card, changing its output changes the
   DJ's setup - agree with the DJ first, or skip and use your laptop's input instead.
3. Terminal: `bash setup_mac.command` (needs internet once; it may install Apple's command line tools first).
4. Terminal: `bash start_mac.command`. It prints the Mac's address. Allow incoming connections, and allow Terminal
   to use the microphone (that is how it hears BlackHole).

## On your laptop (the show)
Do not start the local reactor; open
`http://localhost:8000/index.html?try=classic&reactor=1&rxhost=ADDRESS`
with the DJ laptop's address. The REACTOR light in the panel turns green when it connects.

CPU on the DJ laptop: ~1 core (measured on an i9 laptop: 86% of one core = 3.6% of 24 threads).
