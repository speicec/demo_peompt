import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSaveRequest, createWorkbenchStateFromRecord, formatRequestError, getVariantOptions, summarizeRecord } from '../public/app.js';

const canonicalJson = {
  lighting: { base: 'soft', variants: ['bright', 'dramatic', 'daylight'] },
  mood: { base: 'clean', variants: ['premium', 'modern', 'elegant'] },
  metadata: { seed: 22 }
};

test('frontend shell includes key workflow sections', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.match(html, /Canonical JSON/);
  assert.match(html, /Prompt Library/);
  assert.match(html, /生成 Prompt Package/);
});

test('frontend helper summarizes library records', () => {
  const summary = summarizeRecord({ id: 'prompt_1', version: 2, tags: ['shoes', 'premium'] });
  assert.equal(summary, 'prompt_1 · v2 · shoes, premium');
});

test('frontend helper exposes explicit variant options with active state', () => {
  const options = getVariantOptions(canonicalJson, 'lighting', 1);
  assert.equal(options.length, 4);
  assert.equal(options[0].active, false);
  assert.equal(options[2].active, true);
  assert.match(options[2].label, /dramatic/);
});

test('frontend save helper preserves models, variants, tags, and images', () => {
  const payload = createSaveRequest({
    sourceText: '白色跑鞋主图',
    canonicalJson,
    seed: 22,
    note: 'ui-note',
    selectedModels: ['flux', 'sdxl'],
    variantSelection: { lighting: 1, mood: 2 },
    imageValue: '/tmp/a.png, /tmp/b.png',
    tagValue: 'shoes, premium'
  });
  assert.deepEqual(payload.generationParams.selectedModels, ['flux', 'sdxl']);
  assert.deepEqual(payload.generationParams.variantSelection, { lighting: 1, mood: 2 });
  assert.equal(payload.images.length, 2);
  assert.deepEqual(payload.tags, ['shoes', 'premium']);
});

test('frontend load helper restores workbench state from saved record', () => {
  const viewState = createWorkbenchStateFromRecord({
    source_text: '白色跑鞋主图',
    canonical_json: canonicalJson,
    rendered_prompts: { flux: { positive: 'ok', negative: 'bad' } },
    generation_params: {
      seed: 22,
      selectedModels: ['flux'],
      variantSelection: { lighting: 0, mood: null },
      note: 'saved note'
    },
    tags: ['saved'],
    images: [{ path: '/tmp/a.png', model: 'reference' }]
  });
  assert.equal(viewState.seed, 22);
  assert.deepEqual(viewState.selectedModels, ['flux']);
  assert.deepEqual(viewState.variantSelection, { lighting: 0, mood: null });
  assert.equal(viewState.note, 'saved note');
});

test('frontend error formatter returns message text', () => {
  assert.equal(formatRequestError(new Error('保存失败')), '保存失败');
});
