"""Gera os anúncios em japonês dos movimentos padrão.

Lê client/src/lib/movement-voices.json e grava um MP3 por movimento e por voz em
client/public/audio/voices/<voz>/<arquivo>.mp3.

Requer Python 3.10 a 3.13:
    pip install kokoro-onnx misaki pyopenjtalk-plus jaconv mojimoji fugashi unidic-lite lameenc
Baixe kokoro-v1.0.onnx e voices-v1.0.bin em
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 e execute:
    python scripts/generate-movement-voices.py kokoro-v1.0.onnx voices-v1.0.bin [voz ...]
"""
import json
import re
import sys
import time
from pathlib import Path

import jaconv
import lameenc
import numpy as np
from kokoro_onnx import Kokoro
from misaki import ja

ROOT = Path(__file__).resolve().parent.parent
MAP_FILE = ROOT / "client/src/lib/movement-voices.json"
OUTPUT = ROOT / "client/public/audio/voices"
# Cada voz é uma combinação de vozes do modelo com seus pesos.
VOICES = {
    # jf_alpha sozinha não faz pausas depois da introdução.
    "feminina-1": {"jf_alpha": 0.6, "jf_tebukuro": 0.4},
    "feminina-2": {"jf_gongitsune": 1.0},
    "feminina-3": {"jf_nezumi": 1.0},
    "feminina-4": {"jf_tebukuro": 1.0},
    "masculina-1": {"jm_kumo": 1.0},
}
RATE = 24000
SPEED = 0.9
# Palavras curtas isoladas saem pouco claras no início. Cada frase é falada depois
# de uma introdução ("tsugi wa", "hai", "sore de wa"), que é recortada em seguida.
LEAD_INS = ["soɾe de wa. ", "ʦɨɡʲi wa. ", "hai. "]
SILENCE = 0.03
PHRASE_PAUSE = 0.25
EDGE_PAUSE = 0.12

g2p = ja.JAG2P()


def word_phonemes(word: str) -> str:
    # Katakana, palavra por palavra: evita que "は" inicial seja lido como partícula.
    # O "ウ" que alonga a vogal vira "ー"; do contrário, "kyō" soaria "kyo-u".
    kana = re.sub(r"(?<=[オコソトノホモヨロゴゾドボポョュ])ウ", "ー", jaconv.hira2kata(word))
    return g2p(kana)[0].replace(" ", "")


def phrase_phonemes(phrase: str) -> str:
    return " ".join(word_phonemes(word) for word in phrase.split())


def trim(samples: np.ndarray) -> np.ndarray:
    loud = np.flatnonzero(np.abs(samples) > SILENCE * np.abs(samples).max())
    margin = int(RATE * 0.05)
    return samples[max(0, loud[0] - margin) : loud[-1] + margin]


def after_lead_in(samples: np.ndarray) -> np.ndarray | None:
    """Retorna o que vem depois da maior pausa, ou None se não houver pausa clara."""
    samples = trim(samples)
    step = RATE // 200
    peaks = np.array([np.abs(samples[i : i + step]).max() for i in range(0, len(samples), step)])
    quiet = peaks < SILENCE * peaks.max()
    best_length, best_end, start = 0, 0, None
    for index in range(40, min(len(quiet), 320)):  # entre 0,2 s e 1,6 s
        if quiet[index]:
            start = index if start is None else start
        elif start is not None:
            if index - start > best_length:
                best_length, best_end = index - start, index
            start = None
    return trim(samples[best_end * step - step * 10 :]) if best_length >= 12 else None


def speak(kokoro: Kokoro, phrase: str, voice: np.ndarray) -> tuple[np.ndarray, str]:
    phonemes = phrase_phonemes(phrase) + "."

    def create(text: str, speed: float) -> np.ndarray:
        audio, _ = kokoro.create(text, voice=voice, speed=speed, is_phonemes=True, trim=False)
        return audio.squeeze()

    # Em "いっきょう", a pausa do "っ" seria confundida com a pausa da introdução.
    if "っ" not in phrase[:3]:
        morae = len(re.sub(r"[ゃゅょ ]", "", phrase))
        for lead_in in LEAD_INS:
            audio = after_lead_in(create(lead_in + phonemes, SPEED))
            # Duração incompatível com o tamanho da frase indica um corte no lugar errado.
            if audio is not None and 0.11 * morae + 0.1 <= len(audio) / RATE <= 0.26 * morae + 0.3:
                return audio, lead_in
    return trim(create(phonemes, 0.85)), "isolada"


def save(path: Path, data: bytes) -> None:
    # Programas de sincronização, como o OneDrive, podem bloquear o arquivo por instantes.
    for attempt in range(20):
        try:
            path.write_bytes(data)
            return
        except PermissionError:
            if attempt == 19:
                raise
            time.sleep(1)


def encode_mp3(samples: np.ndarray, rate: int) -> bytes:
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(64)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    encoder.silence()
    pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16).tobytes()
    return bytes(encoder.encode(pcm) + encoder.flush())


def main() -> None:
    kokoro = Kokoro(sys.argv[1], sys.argv[2])
    movements = json.loads(MAP_FILE.read_text(encoding="utf-8"))
    cache: dict[tuple[str, str], np.ndarray] = {}
    selected = sys.argv[3:] or list(VOICES)

    for folder in selected:
        voice = sum(
            kokoro.get_voice_style(name) * weight for name, weight in VOICES[folder].items()
        ).astype(np.float32)
        (OUTPUT / folder).mkdir(parents=True, exist_ok=True)
        for entry in movements.values():
            output_file = entry.get("outputFile", entry.get("file"))
            if not output_file:
                raise ValueError(f"Movement is missing an output file name: {entry}")
            parts = [np.zeros(int(RATE * EDGE_PAUSE))]
            for index, phrase in enumerate(entry["reading"].split("、")):
                if index:
                    parts.append(np.zeros(int(RATE * PHRASE_PAUSE)))
                key = (folder, phrase)
                if key not in cache:
                    cache[key], method = speak(kokoro, phrase, voice)
                    print(folder, phrase, method.strip(), f"{len(cache[key]) / RATE:.2f}s", flush=True)
                parts.append(cache[key])
            parts.append(np.zeros(int(RATE * EDGE_PAUSE)))
            samples = np.concatenate(parts)
            # Mesmo volume percebido em todas as vozes, sem saturar.
            loud = samples[np.abs(samples) > 0.01]
            gain = min(0.12 / np.sqrt(np.mean(loud**2)), 0.95 / np.abs(samples).max())
            save(OUTPUT / folder / f"{output_file}.mp3", encode_mp3(samples * gain, RATE))
        print(f"{folder}: {len(movements)} arquivos")


if __name__ == "__main__":
    main()
