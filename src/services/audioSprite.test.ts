import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import {
  getSpriteClipSegment,
  parseSpriteManifest,
} from './audioSprite';

const validManifest = {
  audio: 'basic-001.mp3',
  voice: 'en-US-AvaMultilingualNeural',
  rate: '-5%',
  clips: [
    { word: 'about', start: 0.05, end: 0.64 },
    { word: 'above', start: 1, end: 1.63 },
  ],
};

test('AUD-R12: parseSpriteManifest accepts a valid manifest (infraestrutura isolada de sprites)', () => {
  const manifest = parseSpriteManifest(validManifest);
  assert.equal(manifest.audio, 'basic-001.mp3');
  assert.equal(manifest.clips.length, 2);
  assert.equal(manifest.clips[0].word, 'about');
});

test('parseSpriteManifest rejects invalid clip timing', () => {
  assert.throws(
    () =>
      parseSpriteManifest({
        ...validManifest,
        clips: [{ word: 'about', start: 0.8, end: 0.2 }],
      }),
    /start.*end|tempo/i,
  );
});

test('getSpriteClipSegment resolves word case-insensitively', () => {
  const manifest = parseSpriteManifest(validManifest);
  const segment = getSpriteClipSegment(manifest, 'ABOVE');
  assert.deepEqual(segment, { start: 1, duration: 0.63 });
});

test('getSpriteClipSegment rejects unknown words', () => {
  const manifest = parseSpriteManifest(validManifest);
  assert.throws(() => getSpriteClipSegment(manifest, 'missing'), /não encontrada/i);
});


test('public sprite manifest has 100 monotonic clips', () => {
  const raw = readFileSync('public/audio/sprites/basic-001.json', 'utf8');
  const manifest = parseSpriteManifest(JSON.parse(raw));
  assert.equal(manifest.clips.length, 100);
  for (const clip of manifest.clips) {
    assert.ok(clip.start >= 0);
    assert.ok(clip.end > clip.start);
  }
  for (let index = 1; index < manifest.clips.length; index += 1) {
    assert.ok(manifest.clips[index].start >= manifest.clips[index - 1].end);
  }
});
