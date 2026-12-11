import assert from 'node:assert/strict';
import { beforeEach, test } from 'vitest';
import 'fake-indexeddb/auto';
import { ttsAudioCacheStore } from './ttsAudioCacheStore';

beforeEach(async () => {
  await ttsAudioCacheStore.clear();
});

test('AUD-R02: put/get persiste áudio e stats agregam contagem e bytes', async () => {
  const audio = new Uint8Array(100).buffer;
  await ttsAudioCacheStore.put('voice::+0%::hello', audio);
  const hit = await ttsAudioCacheStore.get('voice::+0%::hello');
  assert.ok(hit instanceof ArrayBuffer);
  assert.equal(hit?.byteLength, 100);

  const stats = await ttsAudioCacheStore.getStats();
  assert.equal(stats.count, 1);
  assert.equal(stats.totalBytes, 100);

  assert.equal(await ttsAudioCacheStore.get('missing'), null);
});

test('AUD-R02: buffer vazio não é armazenado', async () => {
  await ttsAudioCacheStore.put('empty', new ArrayBuffer(0));
  const stats = await ttsAudioCacheStore.getStats();
  assert.equal(stats.count, 0);
});

test('AUD-R11: clear esvazia o cache sem erro', async () => {
  await ttsAudioCacheStore.put('a', new Uint8Array(10).buffer);
  await ttsAudioCacheStore.put('b', new Uint8Array(10).buffer);
  await ttsAudioCacheStore.clear();
  const stats = await ttsAudioCacheStore.getStats();
  assert.equal(stats.count, 0);
  assert.equal(stats.totalBytes, 0);
});
