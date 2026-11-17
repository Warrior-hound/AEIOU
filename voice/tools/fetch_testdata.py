"""Download legally free test material into testdata/raw (untrusted data, never executed).

  * ccMixter a cappellas (Creative Commons BY / BY-NC, ccmixter.org API, tag "acappella")
    (NOTE 2026-11: ccMixter answers 403 to scripted downloads; nothing was fetched from it)
  * VocalSet (CC BY 4.0, Zenodo 1442513) - fetched with tools/remote_zip.py (range requests), see README
  * JamendoLyrics (Stoller et al. 2019; Creative Commons Jamendo songs with word-level lyric
    alignment, https://github.com/f90/jamendolyrics) -> ASR / vocal-activity ground truth on real mixes
Usage: python tools/fetch_testdata.py [--n-acappella 14] [--n-jamendo 10]
"""
import argparse
import csv
import io
import os
import subprocess
import time
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "testdata", "raw")
JL = "https://raw.githubusercontent.com/f90/jamendolyrics/master/"


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return True
    os.makedirs(os.path.dirname(path), exist_ok=True)
    r = subprocess.run(["curl", "-sSL", "-m", "180", "-o", path, url])
    ok = r.returncode == 0 and os.path.exists(path) and os.path.getsize(path) > 1000
    print(("ok  " if ok else "FAIL"), os.path.basename(path))
    return ok


def text(url):
    return subprocess.run(["curl", "-sSL", "-m", "60", url], capture_output=True).stdout.decode("utf8", "replace")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n-acappella", type=int, default=14)
    ap.add_argument("--n-jamendo", type=int, default=10)
    a = ap.parse_args()
    # ccMixter
    cdir = os.path.join(RAW, "ccmixter")
    lst = text("https://ccmixter.org/api/query?f=csv&tags=acappella&limit=200&dataview=links_dl")
    rows = list(csv.DictReader(io.StringIO(lst)))
    got = 0
    os.makedirs(cdir, exist_ok=True)
    src = open(os.path.join(cdir, "SOURCES.csv"), "w", newline="", encoding="utf8")
    w = csv.writer(src)
    w.writerow(["file", "title", "artist", "page", "download_url"])
    for r in rows:
        u = r.get("download_url", "")
        if not u.lower().endswith(".mp3"):
            continue
        name = f"cc{r['upload_id']}.mp3"
        if get(u, os.path.join(cdir, name)):
            w.writerow([name, r["upload_name"], r["user_name"], r["file_page_url"], u])
            got += 1
        if got >= a.n_acappella:
            break
    src.close()
    # JamendoLyrics (English subset)
    jdir = os.path.join(RAW, "jamendolyrics")
    os.makedirs(jdir, exist_ok=True)
    meta = text(JL + "JamendoLyrics.csv")
    open(os.path.join(jdir, "JamendoLyrics.csv"), "w", encoding="utf8").write(meta)
    n = 0
    for r in csv.DictReader(io.StringIO(meta)):
        if r["Language"] != "English":
            continue
        fp = r["Filepath"]
        stem = fp[:-4]
        q = urllib.parse.quote
        ok = get(JL + "mp3/" + q(fp), os.path.join(jdir, fp))
        get(JL + "annotations/words/" + q(stem) + ".csv", os.path.join(jdir, stem + ".words.csv"))
        get(JL + "lyrics/" + q(stem) + ".txt", os.path.join(jdir, stem + ".txt"))
        n += ok
        if n >= a.n_jamendo:
            break


if __name__ == "__main__":
    main()


# ---------------------------------------------------------------- Wikimedia Commons a cappella
COMMONS = [
    "File:Twinkle Twinkle Little Star - sung with full lyrics.ogg",          # CC0, solo voice, English
    "File:Ievan Polkka short parody.ogg",                                     # CC BY-SA 4.0
    "File:Azerbaijani anthem a capella.ogg",                                  # public domain
    'File:Vocaloid example "Kimigayo" - LUKA V4X Hard 01.flac',               # public domain (synthetic)
    'File:Vocaloid example "Kimigayo" - LEN V4X Serious 01.flac',             # public domain (synthetic)
    "File:Eternal Father, Strong to Save (A cappella chorus with words).mp3", # public domain, choir
    "File:Bihar Folk Gaari Geet Sung by Women During Wedding Ceremony.ogg",   # CC BY-SA 4.0
    "File:Estruna Lale li si (Martinete) Live in Sofia 2015 (sample).ogg",    # CC BY 3.0
    "File:Bice'waan Song.ogg",                                                # public domain
    "File:Bharud a marathi lokgeet.ogg",                                      # CC BY-SA 4.0
]


def fetch_commons():
    import json
    cdir = os.path.join(RAW, "commons")
    os.makedirs(cdir, exist_ok=True)
    rows = []
    for i, title in enumerate(COMMONS):
        api = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo"
               "&iiprop=url|extmetadata&iiextmetadatafilter=LicenseShortName|Artist&titles=" + urllib.parse.quote(title))
        r = subprocess.run(["curl", "-sSL", "-m", "60", "-A", "aeiou-voice-testdata/0.1", api], capture_output=True)
        try:
            p = list(json.loads(r.stdout)["query"]["pages"].values())[0]
            ii = p["imageinfo"][0]
        except Exception:
            print("FAIL", title, r.stdout[:200])
            continue
        url = ii["url"].split("?")[0]
        ext = os.path.splitext(url)[1].lower()
        name = f"commons{i:02d}{ext}"
        path = os.path.join(cdir, name)
        if not os.path.exists(path) or os.path.getsize(path) < 10000:
            time.sleep(4)
            subprocess.run(["curl", "-sSL", "-m", "180", "-A", "aeiou-voice-testdata/0.1", "-o", path, url])
            time.sleep(8)
        lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value")
        rows.append(dict(file=name, title=title, license=lic, url=url))
        print("ok  ", name, lic, title)
    json.dump(rows, open(os.path.join(cdir, "SOURCES.json"), "w"), indent=1)


if __name__ == "__main__" and os.environ.get("FETCH_COMMONS"):
    fetch_commons()
