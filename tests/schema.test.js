import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyCanonicalPrompt, normalizeCanonicalPrompt, validateCanonicalPrompt } from '../src/domain/schema.js';

test('normalizeCanonicalPrompt fills defaults and stays valid', () => {
  const normalized = normalizeCanonicalPrompt({
    source_text: '白色跑鞋主图',
    subject: { name: 'running shoes' }
  }, { seed: 5 });
  assert.equal(normalized.subject.name, 'running shoes');
  assert.equal(normalized.metadata.seed, 5);
  assert.equal(validateCanonicalPrompt({
    ...normalized,
    lighting: { ...normalized.lighting, variants: [] },
    mood: { ...normalized.mood, variants: [] }
  }).valid, true);
});

test('normalizeCanonicalPrompt adds metadata and language defaults', () => {
  const normalized = normalizeCanonicalPrompt({
    source_text: '鞋子主图',
    subject: { name: 'generic product', attributes: 'wrong-type' }
  }, { seed: 7, now: '2026-04-28T00:00:00.000Z' });
  assert.equal(normalized.language, 'zh-CN');
  assert.equal(normalized.metadata.created_at, '2026-04-28T00:00:00.000Z');
  assert.deepEqual(normalized.subject.attributes, []);
});

test('validateCanonicalPrompt reports missing required fields', () => {
  const empty = createEmptyCanonicalPrompt();
  const result = validateCanonicalPrompt(empty);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /source_text/);
  assert.match(result.errors.join(' '), /subject.name/);
});

test('validateCanonicalPrompt rejects wrong adapter shapes', () => {
  const malformed = normalizeCanonicalPrompt({
    source_text: '白色跑鞋主图',
    subject: { name: 'running shoes' }
  });
  const result = validateCanonicalPrompt({
    ...malformed,
    adapter_overrides: { flux: null, sdxl: {}, pony: {} }
  });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /adapter_overrides/);
});
