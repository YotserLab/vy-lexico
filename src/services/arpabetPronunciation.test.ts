import assert from 'node:assert/strict';
import { test } from 'vitest';
import { convertArpabetToPortuguese } from './arpabetPronunciation';

test('converts beady preserving final unstressed /i/', () => {
  assert.equal(convertArpabetToPortuguese('B IY1 D IY0'), 'bí-di');
});

test('converts sleepy preserving final unstressed /i/', () => {
  assert.equal(convertArpabetToPortuguese('S L IY1 P IY0'), 'slí-pi');
});

test('converts cherry with English ch sound', () => {
  assert.equal(convertArpabetToPortuguese('CH EH1 R IY0'), 'tché-ri');
});

test('converts clearly with final /li/', () => {
  assert.equal(convertArpabetToPortuguese('K L IH1 R L IY0'), 'klír-li');
});

test('converts friendly keeping consonant coda before final /i/', () => {
  assert.equal(convertArpabetToPortuguese('F R EH1 N D L IY0'), 'frénd-li');
});

test('converts about with initial unstressed schwa', () => {
  assert.equal(convertArpabetToPortuguese('AH0 B AW1 T'), 'a-báut');
});

test('converts computer using stress and /y/ glide', () => {
  assert.equal(
    convertArpabetToPortuguese('K AH0 M P Y UW1 T ER0'),
    'kom-piú-ter',
  );
});


test('converts unstressed schwa before nt as natural e', () => {
  assert.equal(
    convertArpabetToPortuguese('P R EH1 Z AH0 N T'),
    'pré-zent',
  );
});

test('convertArpabetToPortuguese uses gu before front vowels', () => {
  assert.equal(convertArpabetToPortuguese('AH0 G EH1 N S T'), 'a-guénst');
  assert.equal(convertArpabetToPortuguese('G EH1 T'), 'guét');
});

test('convertArpabetToPortuguese smooths reduced -tual sequences', () => {
  assert.equal(convertArpabetToPortuguese('AE1 K CH AH0 W AH0 L'), 'ék-tchu-al');
});

test('convertArpabetToPortuguese preserves secondary-stress strut vowel', () => {
  assert.equal(convertArpabetToPortuguese('EH1 N IY0 W AH2 N'), 'é-ni-uân');
});
