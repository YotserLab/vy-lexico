const VOWELS = new Set([
  'AA',
  'AE',
  'AH',
  'AO',
  'EH',
  'ER',
  'EY',
  'IH',
  'IY',
  'OW',
  'OY',
  'UH',
  'UW',
  'AY',
  'AW',
]);

const VALID_ONSETS = new Set([
  'P L',
  'P R',
  'P Y',
  'T R',
  'T W',
  'T Y',
  'K L',
  'K R',
  'K W',
  'K Y',
  'B L',
  'B R',
  'B Y',
  'D R',
  'D W',
  'D Y',
  'G L',
  'G R',
  'G W',
  'F L',
  'F R',
  'F Y',
  'S L',
  'S M',
  'S N',
  'S W',
  'S P',
  'S T',
  'S K',
  'SH R',
  'TH R',
  'HH W',
  'HH Y',
  'S P L',
  'S P R',
  'S T R',
  'S K R',
  'S K W',
  'P Y',
  'M Y',
  'N Y',
  'V Y',
]);

const FRONT_VOWELS = new Set(['AE', 'EH', 'ER', 'EY', 'IH', 'IY']);

const CONSONANT_PT: Record<string, string> = {
  B: 'b',
  CH: 'tch',
  D: 'd',
  DH: 'dh',
  F: 'f',
  G: 'g',
  HH: 'h',
  JH: 'dj',
  K: 'k',
  L: 'l',
  M: 'm',
  N: 'n',
  NG: 'ng',
  P: 'p',
  R: 'r',
  S: 's',
  SH: 'sh',
  T: 't',
  TH: 'th',
  V: 'v',
  W: 'u',
  Y: 'i',
  Z: 'z',
  ZH: 'j',
};

interface ParsedPhoneme {
  readonly symbol: string;
  readonly stress: 0 | 1 | 2 | null;
  readonly isVowel: boolean;
}

interface Syllable {
  readonly onset: readonly ParsedPhoneme[];
  readonly nucleus: ParsedPhoneme;
  readonly coda: readonly ParsedPhoneme[];
}

function parsePhoneme(token: string): ParsedPhoneme {
  const match = token.trim().toUpperCase().match(/^([A-Z]+)([012])?$/);
  if (!match) {
    throw new Error(`Fonema ARPAbet inválido: ${token}`);
  }
  const [, symbol, stressRaw] = match;
  const isVowel = VOWELS.has(symbol);
  const stress = stressRaw === undefined ? null : (Number(stressRaw) as 0 | 1 | 2);
  if (isVowel && stress === null) {
    throw new Error(`Vogal ARPAbet sem marcação de stress: ${token}`);
  }
  return { symbol, stress, isVowel };
}

function isValidOnset(cluster: readonly ParsedPhoneme[]): boolean {
  if (cluster.length === 1) return cluster[0].symbol !== 'NG';
  return VALID_ONSETS.has(cluster.map((phoneme) => phoneme.symbol).join(' '));
}

function chooseOnsetSize(cluster: readonly ParsedPhoneme[]): number {
  if (cluster.length === 0) return 0;
  const max = Math.min(3, cluster.length);
  for (let size = max; size >= 2; size -= 1) {
    if (isValidOnset(cluster.slice(cluster.length - size))) {
      return size;
    }
  }
  return isValidOnset(cluster.slice(-1)) ? 1 : 0;
}

function syllabify(phonemes: readonly ParsedPhoneme[]): Syllable[] {
  const vowelIndexes = phonemes
    .map((phoneme, index) => ({ phoneme, index }))
    .filter(({ phoneme }) => phoneme.isVowel)
    .map(({ index }) => index);
  if (vowelIndexes.length === 0) {
    throw new Error('Sequência ARPAbet sem vogais.');
  }

  const onsetSizes = new Array(vowelIndexes.length).fill(0);
  for (let vowelPosition = 0; vowelPosition < vowelIndexes.length - 1; vowelPosition += 1) {
    const currentVowel = vowelIndexes[vowelPosition];
    const nextVowel = vowelIndexes[vowelPosition + 1];
    const cluster = phonemes.slice(currentVowel + 1, nextVowel);
    onsetSizes[vowelPosition + 1] = chooseOnsetSize(cluster);
  }

  return vowelIndexes.map((vowelIndex, vowelPosition) => {
    const previousVowelIndex = vowelPosition === 0 ? -1 : vowelIndexes[vowelPosition - 1];
    const nextVowelIndex =
      vowelPosition === vowelIndexes.length - 1
        ? phonemes.length
        : vowelIndexes[vowelPosition + 1];
    const availableOnset = phonemes.slice(previousVowelIndex + 1, vowelIndex);
    const onsetSize = vowelPosition === 0 ? availableOnset.length : onsetSizes[vowelPosition];
    const onset = availableOnset.slice(availableOnset.length - onsetSize);
    const codaEnd = nextVowelIndex - (vowelPosition + 1 < onsetSizes.length ? onsetSizes[vowelPosition + 1] : 0);
    const coda = phonemes.slice(vowelIndex + 1, codaEnd);
    return { onset, nucleus: phonemes[vowelIndex], coda };
  });
}

function vowelToPortuguese(phoneme: ParsedPhoneme, coda: readonly ParsedPhoneme[]): string {
  const stressed = phoneme.stress === 1;
  switch (phoneme.symbol) {
    case 'AA':
      return stressed ? 'á' : 'a';
    case 'AE':
      return stressed ? 'é' : 'e';
    case 'AH':
      if (!stressed && coda.length === 1 && coda[0].symbol === 'M') return 'o';
      if (!stressed && coda[0]?.symbol === 'N' && coda.some((c) => c.symbol === 'T')) return 'e';
      return phoneme.stress === 1 || phoneme.stress === 2 ? 'â' : 'a';
    case 'AO':
      return stressed ? 'ó' : 'o';
    case 'EH':
      return stressed ? 'é' : 'e';
    case 'ER':
      return stressed ? 'êr' : 'er';
    case 'EY':
      return stressed ? 'êi' : 'êi';
    case 'IH':
      return stressed ? 'í' : 'i';
    case 'IY':
      return stressed ? 'í' : 'i';
    case 'OW':
      return stressed ? 'ôu' : 'ôu';
    case 'OY':
      return stressed ? 'ói' : 'oi';
    case 'UH':
      return stressed ? 'ú' : 'u';
    case 'UW':
      return stressed ? 'ú' : 'u';
    case 'AY':
      return stressed ? 'ái' : 'ai';
    case 'AW':
      return stressed ? 'áu' : 'au';
    default:
      throw new Error(`Vogal ARPAbet não suportada: ${phoneme.symbol}`);
  }
}

function consonantsToPortuguese(
  phonemes: readonly ParsedPhoneme[],
  nucleus?: ParsedPhoneme,
): string {
  return phonemes
    .map((phoneme, index) => {
      const converted = CONSONANT_PT[phoneme.symbol];
      if (!converted) {
        throw new Error(`Consoante ARPAbet não suportada: ${phoneme.symbol}`);
      }
      if (
        phoneme.symbol === 'G' &&
        index === phonemes.length - 1 &&
        nucleus !== undefined &&
        FRONT_VOWELS.has(nucleus.symbol)
      ) {
        return 'gu';
      }
      return converted;
    })
    .join('');
}

function syllableToPortuguese(syllable: Syllable): string {
  return (
    consonantsToPortuguese(syllable.onset, syllable.nucleus) +
    vowelToPortuguese(syllable.nucleus, syllable.coda) +
    consonantsToPortuguese(syllable.coda)
  );
}

function smoothReducedWSequence(phonemes: readonly ParsedPhoneme[]): ParsedPhoneme[] {
  const smoothed: ParsedPhoneme[] = [];
  for (let index = 0; index < phonemes.length; index += 1) {
    const current = phonemes[index];
    const next = phonemes[index + 1];
    const following = phonemes[index + 2];
    if (
      current.symbol === 'AH' &&
      current.stress === 0 &&
      next?.symbol === 'W' &&
      following?.symbol === 'AH' &&
      following.stress === 0
    ) {
      smoothed.push({ ...current, symbol: 'UH' });
      index += 1;
      continue;
    }
    smoothed.push(current);
  }
  return smoothed;
}

export function convertArpabetToPortuguese(arpabet: string): string {
  const parsed = arpabet.trim().split(/\s+/).filter(Boolean).map(parsePhoneme);
  if (parsed.length === 0) return '';
  return syllabify(smoothReducedWSequence(parsed)).map(syllableToPortuguese).join('-');
}
