"""Build the folder that runs the aeiou reactor on a DJ's laptop (see README.md here).

    reactor\\.venv\\Scripts\\python reactor\\dj_bundle\\make_bundle.py D:\\aeiou_dj

Exports the COMMITTED reactor code (git HEAD, never unfinished work) + a PORTABLE Python (a copy of this
interpreter's self-contained runtime) with every package pre-installed (incl. madmom, which needs a compiler to
build). A Windows DJ just double-clicks START_REACTOR.bat - nothing to install. Macs: setup_mac.command (manual for now).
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
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)
    old = os.path.join(out, "reactor")
    if os.path.isdir(old):
        shutil.rmtree(old)
    with tempfile.TemporaryDirectory() as tmp:                      # committed code only
        tar = os.path.join(tmp, "r.tar")
        subprocess.run(["git", "-C", REPO, "archive", "-o", tar, "HEAD", "reactor/reactor", "reactor/requirements.txt",
                        "reactor/monitor.html", "reactor/PROTOCOL.md"], check=True)
        with tarfile.open(tar) as t:
            t.extractall(out, filter="data")
    for f in ("README.md", "START_REACTOR.bat", "setup_mac.command", "start_mac.command"):
        shutil.copy2(os.path.join(HERE, f), out)
        if f.endswith(".command"):                                   # macOS bash breaks on CRLF line ends
            p = os.path.join(out, f)
            with open(p, "rb") as fh:
                b = fh.read().replace(b"\r\n", b"\n")
            with open(p, "wb") as fh:
                fh.write(b)
    with tempfile.TemporaryDirectory() as wh:                        # packages built here, installed into the portable Python
        py = sys.executable
        subprocess.run([py, "-m", "pip", "wheel", "-q", "-r", os.path.join(out, "reactor", "requirements.txt"), "-w", wh], check=True)
        subprocess.run([py, "-m", "pip", "wheel", "-q", "--no-build-isolation", "git+https://github.com/CPJKU/madmom", "-w", wh], check=True)
        base = sys.base_prefix                                         # self-contained (python-build-standalone) runtime
        pdir = os.path.join(out, "python")
        shutil.copytree(base, pdir, ignore=shutil.ignore_patterns("__pycache__", "site-packages"))
        os.makedirs(os.path.join(pdir, "Lib", "site-packages"), exist_ok=True)
        for root, _, files in os.walk(pdir):                            # uv marks its runtimes externally-managed
            if "EXTERNALLY-MANAGED" in files:
                os.remove(os.path.join(root, "EXTERNALLY-MANAGED"))
        pp = os.path.join(pdir, "python.exe")
        subprocess.run([pp, "-m", "ensurepip"], check=True, capture_output=True)
        subprocess.run([pp, "-m", "pip", "install", "-q", "--no-index", "--find-links", wh, "-r",
                        os.path.join(out, "reactor", "requirements.txt"), "madmom"], check=True)
    print("bundle ready:", out, "| commit", subprocess.run(["git", "-C", REPO, "rev-parse", "--short", "HEAD"],
                                                          capture_output=True, text=True).stdout.strip())


if __name__ == "__main__":
    main()
