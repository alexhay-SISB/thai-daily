"""Build static Thai practice audio from the public vocabulary.

Voice: Meta MMS Thai (facebook/mms-tts-tha), CC BY-NC 4.0.
"""
import argparse
import io
import json
from pathlib import Path
import subprocess

from imageio_ffmpeg import get_ffmpeg_exe
from scipy.io.wavfile import write
import torch
from transformers import AutoTokenizer, VitsModel

ROOT = Path(__file__).resolve().parents[1]
MODEL = "facebook/mms-tts-tha"
REVISION = "fcecc37a91566f4a36ba6c6c8aa39830ff6daa9d"


def build(output):
    words = json.loads((ROOT / "words.json").read_text())
    output.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(2)
    torch.manual_seed(23)
    tokenizer = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
    voice = VitsModel.from_pretrained(MODEL, revision=REVISION, use_safetensors=True).eval()
    ffmpeg = get_ffmpeg_exe()
    for word in words:
        for kind, phrase in (("word", word["thai"]), ("example", word["example"]["thai"])):
            inputs = tokenizer(phrase, return_tensors="pt")
            if not inputs.input_ids.numel():
                raise ValueError(f"Empty Thai pronunciation for {kind} {word['id']}")
            with torch.inference_mode():
                wave = voice(**inputs).waveform.squeeze(0).numpy()
            wav = io.BytesIO()
            write(wav, voice.config.sampling_rate, wave)
            subprocess.run(
                [ffmpeg, "-loglevel", "error", "-y", "-i", "pipe:0", "-c:a",
                 "libmp3lame", "-b:a", "48k", str(output / f"{kind}-{word['id']}.mp3")],
                input=wav.getvalue(), check=True,
            )
        if word["id"] % 30 == 0:
            print(f"Generated Thai clips through word {word['id']}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    build(parser.parse_args().output)
