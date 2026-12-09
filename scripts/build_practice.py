"""Compile the authored Thai sentences with two phonetic guides."""
from pathlib import Path
import json
import unicodedata

from pythainlp import word_tokenize
from vachanatts.TH_G2P import g2p, validate
from vachanatts.text_cleaner import clean_text

ROOT = Path(__file__).resolve().parents[1]
ONSETS = {
    "?": ("", ""), "p": ("bp", "p"), "t": ("dt", "t"), "k": ("g", "g"),
    "P": ("ph", "ph"), "T": ("th", "th"), "K": ("kh", "kh"),
    "c": ("j", "j"), "C": ("ch", "ch"), "j": ("y", "y"), "N": ("ng", "ng"),
}
VOWELS = {
    "a": ("a", "a"), "A": ("aa", "aa"), "i": ("i", "i"), "I": ("ii", "ee"),
    "u": ("u", "u"), "U": ("uu", "oo"), "v": ("ue", "ue"), "V": ("ue", "ue"),
    "e": ("e", "e"), "E": ("ee", "ay"), "y": ("ae", "air"), "Y": ("ae", "air"),
    "o": ("o", "o"), "O": ("oo", "oh"), "x": ("aw", "or"), "X": ("aw", "or"),
    "z": ("oe", "er"), "Z": ("oe", "er"), "J": ("ia", "ia"),
    "W": ("uea", "uea"), "R": ("ua", "ua"),
}
TONES = {"1": ("", "→"), "2": ("\u0300", "↓"), "3": ("\u0302", "↘"), "4": ("\u0301", "↑"), "5": ("\u030c", "↗")}
CODAS = {"-": "", "?": "", "j": "i", "N": "ng"}


def spell_syllable(code):
    if not validate(code):
        raise ValueError(f"Cannot read syllable code {code!r}")
    vowel, coda, tone = code[-3:]
    onset = code[:-3]
    onset_letters = [ONSETS.get(char, (char, char)) for char in onset]
    a_onset = "".join(a for a, _ in onset_letters)
    c_onset = "".join(c for _, c in onset_letters)
    a_vowel, c_vowel = VOWELS[vowel]
    ending = CODAS.get(coda, coda)
    if vowel == "a" and coda == "w":
        ending = "o"
    mark, arrow = TONES[tone]
    accented = unicodedata.normalize("NFC", a_vowel[0] + mark + a_vowel[1:])
    return a_onset + accented + ending, c_onset + c_vowel + ending + arrow


def guides(thai):
    words = g2p(word_tokenize(clean_text(thai)), return_tokens=True, decoded=False)
    a_words, c_words = [], []
    for token, phones in words:
        if not any("\u0e01" <= char <= "\u0e2e" for char in token):
            continue
        if not phones.strip():
            raise ValueError(f"No phonetic guide for {token!r}")
        a_syllables, c_syllables = zip(*(spell_syllable(code) for code in phones.split()))
        a_words.append("-".join(a_syllables))
        c_words.extend(c_syllables)
    return " ".join(a_words), " ".join(c_words)


def build():
    words = json.loads((ROOT / "words.json").read_text())
    rows = (ROOT / "scripts/practice-sentences.tsv").read_text().splitlines()
    practice = {}
    seen = set()
    for word, row in zip(words, rows, strict=True):
        word_id, *examples = row.split("\t")
        if int(word_id) != word["id"] or len(examples) != 3:
            raise ValueError(f"Expected three examples for word {word['id']}")
        practice[word_id] = []
        for example in examples:
            thai, english = example.split("|")
            key = "".join(thai.split())
            if word["thai"] not in thai or not english or key in seen or key == "".join(word["example"]["thai"].split()):
                raise ValueError(f"Invalid new example for word {word_id}: {thai}")
            seen.add(key)
            try:
                phonetic, simple = guides(thai)
            except (KeyError, ValueError) as error:
                raise ValueError(f"Example for word {word_id}: {thai}") from error
            practice[word_id].append({"thai": thai, "english": english, "phonetic": phonetic, "simple": simple})
    rendered = ",\n".join(f'  "{key}":{json.dumps(value, ensure_ascii=False, separators=(",", ":"))}' for key, value in practice.items())
    (ROOT / "practice.json").write_text("{\n" + rendered + "\n}\n")


if __name__ == "__main__":
    build()
