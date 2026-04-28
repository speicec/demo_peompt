import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPromptFromText, buildPromptFromCanonicalJson, PromptInputError } from '../src/services/promptWorkflow.js';

const sourceText = '帮我生成一张白色跑鞋的电商主图，纯净渐变背景，高级感，柔光棚拍，适合 Flux、SDXL 和 Pony。';

test('buildPromptFromText creates canonical JSON and model prompts', async () => {
  const result = await buildPromptFromText({ sourceText, seed: 12345 });
  assert.equal(result.canonicalJson.subject.name, 'running shoes');
  assert.equal(result.canonicalJson.negative_prompt.includes('low quality'), true);
  assert.equal(result.canonicalJson.lighting.variants.length, 3);
  assert.equal(result.canonicalJson.mood.variants.length, 3);
  assert.deepEqual(Object.keys(result.renderedPrompts), ['flux', 'sdxl', 'pony']);
});

test('buildPromptFromCanonicalJson is deterministic for the same seed', () => {
  const first = buildPromptFromCanonicalJson({
    sourceText,
    seed: 99,
    canonicalJson: {
      source_text: sourceText,
      subject: { name: 'running shoes', category: 'product', attributes: ['white'] },
      lighting: { base: 'soft diffused studio lighting' },
      mood: { base: 'clean and trustworthy' }
    }
  });
  const second = buildPromptFromCanonicalJson({
    sourceText,
    seed: 99,
    canonicalJson: {
      source_text: sourceText,
      subject: { name: 'running shoes', category: 'product', attributes: ['white'] },
      lighting: { base: 'soft diffused studio lighting' },
      mood: { base: 'clean and trustworthy' }
    }
  });
  assert.deepEqual(first.canonicalJson.lighting.variants, second.canonicalJson.lighting.variants);
  assert.deepEqual(first.canonicalJson.mood.variants, second.canonicalJson.mood.variants);
});

test('custom negative prompt and variants survive rerender', () => {
  const result = buildPromptFromCanonicalJson({
    sourceText,
    seed: 10,
    selectedModels: ['flux'],
    variantSelection: { lighting: 0 },
    canonicalJson: {
      source_text: sourceText,
      subject: { name: 'running shoes', category: 'product', attributes: ['white'] },
      lighting: { base: 'soft diffused studio lighting', variants: ['custom light 1', 'custom light 2', 'custom light 3'] },
      mood: { base: 'clean and trustworthy', variants: ['custom mood 1', 'custom mood 2', 'custom mood 3'] },
      negative_prompt: 'custom negative'
    }
  });
  assert.equal(result.canonicalJson.negative_prompt, 'custom negative');
  assert.equal(result.canonicalJson.lighting.variants[0], 'custom light 1');
  assert.match(result.renderedPrompts.flux.positive, /custom light 1/);
});

test('golden snapshot for prompt package remains stable', async () => {
  const result = await buildPromptFromText({ sourceText, seed: 12345, now: '2026-04-28T00:00:00.000Z' });
  const snapshot = JSON.parse(await readFile('tests/golden/prompt-package.json', 'utf8'));
  const fluxSnapshot = JSON.parse(await readFile('tests/golden/flux-render.json', 'utf8'));
  const sdxlSnapshot = JSON.parse(await readFile('tests/golden/sdxl-render.json', 'utf8'));
  const ponySnapshot = JSON.parse(await readFile('tests/golden/pony-render.json', 'utf8'));
  const negativeSnapshot = (await readFile('tests/golden/negative-prompt.txt', 'utf8')).trim();
  assert.deepEqual(result, snapshot);
  assert.deepEqual(result.renderedPrompts.flux, fluxSnapshot);
  assert.deepEqual(result.renderedPrompts.sdxl, sdxlSnapshot);
  assert.deepEqual(result.renderedPrompts.pony, ponySnapshot);
  assert.equal(result.canonicalJson.negative_prompt, negativeSnapshot);
});

test('vague input returns actionable error', async () => {
  await assert.rejects(() => buildPromptFromText({ sourceText: '好看一点', seed: 1 }), PromptInputError);
});
