import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, readFile } from 'node:fs/promises';
import { PromptLibraryStore } from '../src/services/libraryStore.js';

const sampleRecord = {
  sourceText: '白色跑鞋电商主图',
  canonicalJson: { source_text: '白色跑鞋电商主图' },
  renderedPrompts: { flux: { positive: 'a', negative: 'b' } },
  generationParams: { seed: 12 },
  images: [{ path: '/tmp/example.png', model: 'flux' }],
  tags: ['shoes', 'studio']
};

test('library save, list, get, and clone work', async () => {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), 'prompt-library-'));
  const store = new PromptLibraryStore({ rootDir });
  const saved = await store.saveRecord(sampleRecord);
  const listed = await store.listRecords();
  assert.equal(listed.length, 1);
  const loaded = await store.getRecord(saved.id);
  assert.equal(loaded.id, saved.id);
  const cloned = await store.cloneRecord(saved.id, { tags: ['clone'] });
  assert.equal(cloned.parent_id, saved.id);
  assert.equal(cloned.version, 2);
  const file = JSON.parse(await readFile(path.join(rootDir, 'prompt-library.json'), 'utf8'));
  assert.equal(file.length, 2);
});
