import test from 'node:test';
import assert from 'node:assert/strict';
import { generateNegativePrompt } from '../src/services/negativePrompt.js';

const prompt = {
  subject: { category: 'product' },
  constraints: { must_avoid: ['low contrast', 'logo distortion'] }
};

test('generateNegativePrompt includes generic and category terms', () => {
  const value = generateNegativePrompt(prompt);
  assert.match(value, /low quality/);
  assert.match(value, /damaged packaging/);
});

test('generateNegativePrompt preserves explicit must_avoid terms', () => {
  const value = generateNegativePrompt(prompt);
  assert.match(value, /low contrast/);
  assert.match(value, /logo distortion/);
});
