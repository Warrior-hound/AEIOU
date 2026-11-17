"""Read selected members of a remote zip over HTTP range requests (no full download).
Usage: python tools/remote_zip.py URL list [pattern]
       python tools/remote_zip.py URL get OUTDIR regex [max_files]"""
import io
import os
import re
import sys
import urllib.request
import zipfile

UA = {"User-Agent": "aeiou-voice-testdata/0.1"}


class HttpRangeFile(io.RawIOBase):
    def __init__(self, url):
        self.url = url
        req = urllib.request.Request(url, headers=dict(UA, Range="bytes=0-0"))
        with urllib.request.urlopen(req, timeout=60) as r:
            self.size = int(r.headers["Content-Range"].split("/")[-1])
            self.url = r.geturl()
        self.pos = 0
        self.cache = {}

    def seekable(self):
        return True

    def readable(self):
        return True

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos

    def tell(self):
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        if n == 0 or self.pos >= self.size:
            return b""
        b0, bd = getattr(self, "_b0", -1), getattr(self, "_bd", b"")
        if not (b0 <= self.pos and self.pos + n <= b0 + len(bd)):
            want = max(n, 1 << 16) if n < (1 << 16) else n
            if n >= 4096:
                want = max(n, 4 << 20)        # bulk member reads: fetch 4 MB at a time
            end = min(self.size, self.pos + want) - 1
            req = urllib.request.Request(self.url, headers=dict(UA, Range=f"bytes={self.pos}-{end}"))
            with urllib.request.urlopen(req, timeout=120) as r:
                bd = r.read()
            b0 = self.pos
            self._b0, self._bd = b0, bd
        i = self.pos - b0
        out = bd[i:i + n]
        self.pos += len(out)
        return out

    def readinto(self, b):
        d = self.read(len(b))
        b[:len(d)] = d
        return len(d)


def main():
    url, cmd = sys.argv[1], sys.argv[2]
    z = zipfile.ZipFile(HttpRangeFile(url))
    if cmd == "list":
        pat = re.compile(sys.argv[3]) if len(sys.argv) > 3 else None
        for i in z.infolist():
            if pat is None or pat.search(i.filename):
                print(i.file_size, i.filename)
    else:
        out, pat = sys.argv[3], re.compile(sys.argv[4])
        mx = int(sys.argv[5]) if len(sys.argv) > 5 else 10 ** 9
        k = 0
        for i in z.infolist():
            if i.is_dir() or not pat.search(i.filename):
                continue
            dst = os.path.join(out, i.filename.replace("/", "__"))
            if not os.path.exists(dst):
                os.makedirs(out, exist_ok=True)
                with z.open(i) as src, open(dst, "wb") as f:
                    f.write(src.read())
            print("ok", dst)
            k += 1
            if k >= mx:
                break


if __name__ == "__main__":
    main()
