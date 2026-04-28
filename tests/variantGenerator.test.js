import test from 'node:test';
import assert from 'node:assert/strict';
import { applyVariants } from '../src/services/variantGenerator.js';

const prompt = {
  lighting: { base: 'soft diffused studio lighting', variants: [] },
  mood: { base: 'clean and trustworthy', variants: [] },
  metadata: { seed: 22 }
};

test('applyVariants creates exactly three variants per field', () => {
  const result = applyVariants(structuredClone(prompt), 22);
  assert.equal(result.lighting.variants.length, 3);
  assert.equal(result.mood.variants.length, 3);
});

test('applyVariants is deterministic for the same seed', () => {
  const first = applyVariants(structuredClone(prompt), 22);
  const second = applyVariants(structuredClone(prompt), 22);
  assert.deepEqual(first.lighting.variants, second.lighting.variants);
  assert.deepEqual(first.mood.variants, second.mood.variants);
});

test('applyVariants produces options distinct from the base value', () => {
  const result = applyVariants(structuredClone(prompt), 22);
  assert.equal(result.lighting.variants.every((value) => value !== prompt.lighting.base), true);
  assert.equal(result.mood.variants.every((value) => value !== prompt.mood.base), true);
});
