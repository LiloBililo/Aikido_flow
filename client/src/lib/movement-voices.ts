import movementVoices from "./movement-voices.json";

// Audio files are created by scripts/generate-movement-voices.py.
export const TRAINING_VOICES = [
  "feminina-1",
  "feminina-2",
  "feminina-3",
  "feminina-4",
  "masculina-1",
] as const;

export type TrainingVoice = (typeof TRAINING_VOICES)[number];

const STORAGE_KEY = "aikido-flow-training-voice";
const PREVIEW_MOVEMENT = "Gyaku Hanmi - Morotedori Kokyo-ho (omote)";
const voicesByName: Record<string, { file: string | null; outputFile?: string; reading: string }> = movementVoices;

export function isTrainingVoice(value: unknown): value is TrainingVoice {
  return TRAINING_VOICES.some(voice => voice === value);
}

export function getSavedTrainingVoice(): TrainingVoice {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return isTrainingVoice(saved) ? saved : TRAINING_VOICES[0];
}

export function saveTrainingVoice(voice: TrainingVoice) {
  window.localStorage.setItem(STORAGE_KEY, voice);
}

export function getMovementVoicePath(name: string, voice: TrainingVoice): string | undefined {
  const file = Object.hasOwn(voicesByName, name) ? voicesByName[name].file : undefined;
  return file ? `/audio/voices/${voice}/${file}.mp3` : undefined;
}

export function getVoicePreviewPath(voice: TrainingVoice): string {
  return getMovementVoicePath(PREVIEW_MOVEMENT, voice)!;
}

const VOWELS = "aiueo";
const KANA_ROWS: Record<string, string[]> = {
  "": ["あ", "い", "う", "え", "お"],
  k: ["か", "き", "く", "け", "こ"],
  g: ["が", "ぎ", "ぐ", "げ", "ご"],
  gu: ["ぐあ", "ぎ", "ぐう", "げ", "ぐお"],
  s: ["さ", "し", "す", "せ", "そ"],
  z: ["ざ", "じ", "ず", "ぜ", "ぞ"],
  t: ["た", "ち", "つ", "て", "と"],
  d: ["だ", "ぢ", "づ", "で", "ど"],
  n: ["な", "に", "ぬ", "ね", "の"],
  h: ["は", "ひ", "ふ", "へ", "ほ"],
  b: ["ば", "び", "ぶ", "べ", "ぼ"],
  p: ["ぱ", "ぴ", "ぷ", "ぺ", "ぽ"],
  m: ["ま", "み", "む", "め", "も"],
  r: ["ら", "り", "る", "れ", "ろ"],
  y: ["や", "", "ゆ", "", "よ"],
  w: ["わ", "", "", "", "を"],
  f: ["", "", "ふ", "", ""],
  ts: ["", "", "つ", "", ""],
  sh: ["しゃ", "し", "しゅ", "", "しょ"],
  ch: ["ちゃ", "ち", "ちゅ", "", "ちょ"],
  j: ["じゃ", "じ", "じゅ", "", "じょ"],
};
for (const [consonant, kana] of Object.entries({
  k: "き", g: "ぎ", n: "に", h: "ひ", b: "び", p: "ぴ", m: "み", r: "り",
})) {
  KANA_ROWS[`${consonant}y`] = [`${kana}ゃ`, "", `${kana}ゅ`, "", `${kana}ょ`];
}

// Long vowels are usually omitted when Aikido terms are written in Latin letters.
function addLongVowels(word: string): string {
  return word
    .replace(/^(ik|ni|san|yon|go)kyo$/, "$1kyou")
    .replace(/^(sho|ryo|jo)(?=(men|te|dan))/, "$1u")
    .replace(/^(kokyu|chu|ju)(?=(ho|dan|ji|$))/, "$1u")
    .replace(/^shiho/, "shihou")
    .replace(/(^|kokyuu)ho$/, "$1hou");
}

function wordToKana(word: string): string | null {
  let rest = word;
  let kana = "";
  while (rest) {
    if (/^([kstpgdbz])\1/.test(rest) || rest.startsWith("tch")) {
      kana += "っ";
      rest = rest.slice(1);
      continue;
    }
    if (/^n(?![aiueoy])/.test(rest) || /^m[bpm]/.test(rest)) {
      kana += "ん";
      rest = rest.slice(1);
      continue;
    }
    // "gue" and "gui" are common Portuguese spellings of "ge" and "gi".
    const match = /^(gu(?=[ei])|[^aiueo]{0,2})([aiueo])/.exec(rest);
    const syllable = match && KANA_ROWS[match[1]]?.[VOWELS.indexOf(match[2])];
    if (!match || !syllable) return null;
    kana += syllable;
    rest = rest.slice(match[0].length);
  }
  return kana;
}

/** Converts a romanized Japanese name to kana, or returns null if any word is not Japanese. */
export function romajiToKana(name: string): string | null {
  const words = name
    .toLowerCase()
    .replace(/[ōô]/g, "ou")
    .replace(/[ūû]/g, "uu")
    .split(/[\s\-–—_.,;:/()'’"]+/)
    .filter(Boolean)
    .map(word => wordToKana(addLongVowels(word)));
  return words.length > 0 && words.every(word => word !== null) ? words.join(" ") : null;
}

/** Uses the device's Japanese voice, when there is one, for names without an audio file. */
export function createNameUtterance(name: string): SpeechSynthesisUtterance {
  const voice = window.speechSynthesis
    .getVoices()
    .find(({ lang }) => /^ja\b/i.test(lang));
  const kana = voice ? romajiToKana(name) : null;
  const utterance = new SpeechSynthesisUtterance(kana ?? name);
  if (voice && kana) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  utterance.rate = 0.9;
  return utterance;
}
