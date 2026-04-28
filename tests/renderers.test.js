import test from 'node:test';
import assert from 'node:assert/strict';
import { applyVariantSelection, renderModelPrompts } from '../src/services/renderers.js';

const prompt = {
  source_text: 'demo',
  subject: { name: 'running shoes', attributes: ['white'] },
  scene: { location: 'studio', background: 'clean gradient', props: [] },
  composition: { shot_type: 'hero shot', angle: 'three-quarter', framing: 'centered' },
  style: { visual_style: 'premium commercial photography', color_palette: ['white'] },
  lighting: { base: 'soft diffused studio lighting', variants: ['high-key studio lighting', 'side-lit dramatic lighting', 'bright e-commerce catalog lighting'] },
  mood: { base: 'clean and trustworthy', variants: ['minimal and premium', 'energetic and modern', 'calm and elegant'] },
  quality: { details: ['sharp focus'] },
  constraints: { must_include: [], must_avoid: [] },
  negative_prompt: 'low quality',
  adapter_overrides: { flux: {}, sdxl: {}, pony: {} }
};

test('applyVariantSelection swaps in the chosen variants', () => {
  const selected = applyVariantSelection(prompt, { lighting: 1, mood: 2 });
  assert.equal(selected.lighting.base, 'side-lit dramatic lighting');
  assert.equal(selected.mood.base, 'calm and elegant');
});

test('renderModelPrompts returns non-empty prompts for all adapters', () => {
  const rendered = renderModelPrompts(prompt, ['flux', 'sdxl', 'pony'], { variantSelection: { lighting: 0, mood: 1 } });
  assert.equal(Object.keys(rendered).length, 3);
  assert.match(rendered.flux.positive, /high-key studio lighting/);
  assert.match(rendered.sdxl.positive, /energetic and modern/);
  assert.match(rendered.pony.negative, /low quality/);
});
