"""Build the folder that runs the aeiou reactor on a DJ's laptop (see README.md here).

    reactor\\.venv\\Scripts\\python reactor\\dj_bundle\\make_bundle.py D:\\aeiou_dj

Exports the COMMITTED reactor code (git HEAD, never unfinished work) + these scripts, and pre-builds the Windows
packages (incl. madmom, which needs a compiler) into wheels/ so a Windows DJ laptop installs offline. Macs install
online (setup_mac.command). Refuses to write into a folder that has a .venv (that copy would not run elsewhere).
"""
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    out = os.path.abspath(sys.argv[1])
    if os.path.commonpath([out, REPO]) == REPO:
        sys.exit("put the bundle outside the repo")
    if os.path.exists(os.path.join(out, ".venv")):
        sys.exit(f"{out} contains a .venv - delete it first (a venv cannot be copied to another laptop)")
    os.makedirs(out, exist_ok=True)
    old = os.path.join(out, "reactor")
    if os.path.isdir(old):
        shutil.rmtree(old)
    with tempfile.TemporaryDirectory() as tmp:                      # committed code only
        tar = os.path.join(tmp, "r.tar")
        subprocess.run(["git", "-C", REPO, "archive", "-o", tar, "HEAD", "reactor/reactor", "reactor/requirements.txt",
                        "reactor/monitor.html", "reactor/PROTOCOL.md"], check=True)
        with tarfile.open(tar) as t:
            t.extractall(out, filter="data")
    for f in ("README.md", "setup_windows.bat", "start_windows.bat", "setup_mac.command", "start_mac.command"):
        shutil.copy2(os.path.join(HERE, f), out)
        if f.endswith(".command"):                                   # macOS bash breaks on CRLF line ends
            p = os.path.join(out, f)
            with open(p, "rb") as fh:
                b = fh.read().replace(b"
", b"
")
            with open(p, "wb") as fh:
                fh.write(b)
    wh = os.path.join(out, "wheels")
    os.makedirs(wh, exist_ok=True)
    py = sys.executable
    subprocess.run([py, "-m", "pip", "wheel", "-q", "-r", os.path.join(out, "reactor", "requirements.txt"), "-w", wh], check=True)
    if not any(n.startswith("madmom-") for n in os.listdir(wh)):
        subprocess.run([py, "-m", "pip", "wheel", "-q", "--no-build-isolation", "git+https://github.com/CPJKU/madmom", "-w", wh], check=True)
    print("bundle ready:", out, "| commit", subprocess.run(["git", "-C", REPO, "rev-parse", "--short", "HEAD"],
                                                          capture_output=True, text=True).stdout.strip())


if __name__ == "__main__":
    main()
