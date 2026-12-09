"""Build static Thai audio using VIZINTZOR's VachanaTTS voices (MIT)."""
import argparse
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

from imageio_ffmpeg import get_ffmpeg_exe
import numpy as np
import onnxruntime as ort
from vachanatts.config import Config, SpeechConfig
from vachanatts.voice import Voice

ROOT = Path(__file__).resolve().parents[1]
MODEL = "https://huggingface.co/VIZINTZOR/VachanaTTS/resolve"
REVISION = "6fa5f03a26f8ec0c0e0582e9e6812efa84d38688"
VOICES = {"vachana-female": "th_f_2", "vachana-male": "th_m_1"}


def download_model_file(source, target):
    subprocess.run(
        ["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "3",
         "--connect-timeout", "20", "--max-time", "180", "--output", str(target),
         f"{MODEL}/{REVISION}/{source}?download=true"],
        check=True,
    )


def encode_voice(output, config_path, model_path, words, practice):
    output.mkdir(parents=True, exist_ok=True)
    config = Config.from_dict(json.loads(config_path.read_text()))
    ort.disable_telemetry_events()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(model_path), sess_options=options, providers=["CPUExecutionProvider"])
    voice = Voice(session=session, config=config)
    synthesis = SpeechConfig(volume=0.85)
    ffmpeg = get_ffmpeg_exe()
    for word in words:
        word_id = word["id"]
        clips = [(f"word-{word_id}", word["thai"]), (f"example-{word_id}", word["example"]["thai"])]
        clips.extend((f"practice-{word_id}-{n}", sentence["thai"])
                     for n, sentence in enumerate(practice[str(word_id)], 1))
        for clip, phrase in clips:
            chunks = list(voice.synthesize(phrase, syn_config=synthesis))
            if not chunks or not any(np.max(np.abs(chunk.audio_float_array), initial=0) > 0.01 for chunk in chunks):
                raise ValueError(f"Missing spoken audio for {output.name} {clip}: {phrase}")
            wav = io.BytesIO()
            with wave.open(wav, "wb") as writer:
                writer.setparams((1, 2, config.sample_rate, 0, "NONE", "not compressed"))
                for chunk in chunks:
                    writer.writeframes(chunk.audio_int16_bytes)
            subprocess.run(
                [ffmpeg, "-loglevel", "error", "-y", "-i", "pipe:0",
                 "-af", "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08",
                 "-c:a",
                 "libmp3lame", "-b:a", "64k", str(output / f"{clip}.mp3")],
                input=wav.getvalue(), check=True,
            )
        if word["id"] % 50 == 0:
            print(f"Generated {output.name} clips through word {word['id']}", flush=True)


def build(output):
    words = json.loads((ROOT / "words.json").read_text())
    practice = json.loads((ROOT / "practice.json").read_text())
    with TemporaryDirectory() as temporary:
        model_dir = Path(temporary)
        config_path = model_dir / "speaker_config.json"
        download_model_file("speaker_config.json", config_path)
        for name, model in VOICES.items():
            model_path = model_dir / f"{model}.onnx"
            download_model_file(f"voices/{model}.onnx", model_path)
            encode_voice(output / name, config_path, model_path, words, practice)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    build(parser.parse_args().output)
