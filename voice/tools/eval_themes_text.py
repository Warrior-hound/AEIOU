"""Theme mapping on perfect transcripts (isolates the word->theme step from ASR errors):
14 theme lines (one expected theme each) + 6 neutral lines + 12 generic pop-lyric lines that should
NOT trigger a theme (or only weakly).  Prints hits per line."""
import json
import os

from common import ROOT

GENERIC = ["I don't know what to say to you", "tell me why you had to go", "we can make it if we try",
           "never gonna let you down", "all I want is you right here", "come on and take my hand",
           "everybody get up now", "it's time to let it go", "I'm waiting for the call", "say it again",
           "nothing else matters now", "you and me tonight"]


def main():
    from voice.themes import ThemeEngine
    th = ThemeEngine(os.path.join(ROOT, "themes.yaml"))
    L = json.load(open(os.path.join(ROOT, "tools", "tts_lines.json")))
    ok = tot = 0
    for text, exp in L["theme_lines"]:
        hits = th.analyse([(w, 0.9) for w in text.split()])
        names = sorted({th.names[i] for i, _, _ in hits})
        tot += 1
        ok += exp[0] in names
        print(f"{'OK ' if exp[0] in names else 'MISS'} {exp[0]:9s} <- {names}")
    fp = 0
    for text in [t for t, _ in L["neutral_lines"]] + GENERIC:
        hits = th.analyse([(w, 0.9) for w in text.split()])
        names = sorted({(th.names[i], k) for i, _, k in hits})
        fp += bool(hits)
        print(f"{'FP ' if hits else 'ok '} neutral <- {names}")
    print(f"theme recall {ok}/{tot}; neutral/generic lines with any hit: {fp}/{len(L['neutral_lines']) + len(GENERIC)}")


if __name__ == "__main__":
    main()
