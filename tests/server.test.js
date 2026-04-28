import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import { once } from 'node:events';
import { createApp } from '../src/server.js';
import { loadLocalEnv } from '../src/services/env.js';

await loadLocalEnv();

async function withServer(run) {
  const libraryRoot = await mkdtemp(path.join(os.tmpdir(), 'prompt-server-'));
  const server = createApp({ libraryRoot });
  server.listen(0);
  await once(server, 'listening');
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await run(baseUrl);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

test('health endpoint responds', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`);
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.ok, true);
  });
});

test('config endpoint reports llm configuration', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/config`);
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.provider, 'openai-compatible');
    assert.equal(payload.model, 'deepseek-v4-flash');
    assert.equal(payload.configured, true);
  });
});

test('workflow generation and validated library save round-trip state', async () => {
  await withServer(async (baseUrl) => {
    const generationResponse = await fetch(`${baseUrl}/api/workflows/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceText: '帮我生成一张白色跑鞋的电商主图，纯净渐变背景，高级感，柔光棚拍，适合 Flux、SDXL 和 Pony。',
        seed: 321,
        selectedModels: ['flux', 'sdxl']
      })
    });
    const generationPayload = await generationResponse.json();
    assert.equal(generationResponse.status, 200);
    assert.deepEqual(Object.keys(generationPayload.renderedPrompts), ['flux', 'sdxl']);

    const saveResponse = await fetch(`${baseUrl}/api/library/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceText: generationPayload.canonicalJson.source_text,
        canonicalJson: generationPayload.canonicalJson,
        renderedPrompts: { flux: { positive: 'STALE', negative: 'STALE' } },
        generationParams: {
          seed: 321,
          selectedModels: ['flux', 'sdxl'],
          variantSelection: { lighting: 1, mood: 2 },
          note: 'roundtrip'
        },
        images: [],
        tags: ['test']
      })
    });
    const saved = await saveResponse.json();
    assert.equal(saveResponse.status, 201);
    assert.deepEqual(Object.keys(saved.rendered_prompts), ['flux', 'sdxl']);
    assert.notEqual(saved.rendered_prompts.flux.positive, 'STALE');
    assert.equal(saved.generation_params.seed, 321);
    assert.deepEqual(saved.generation_params.selectedModels, ['flux', 'sdxl']);
    assert.deepEqual(saved.generation_params.variantSelection, { lighting: 1, mood: 2 });

    const recordResponse = await fetch(`${baseUrl}/api/library/${saved.id}`);
    const record = await recordResponse.json();
    assert.equal(record.id, saved.id);
    assert.equal(record.generation_params.note, 'roundtrip');

    const cloneResponse = await fetch(`${baseUrl}/api/library/${saved.id}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tags: ['cloned'],
        generationParams: { note: 'clone note' },
        canonicalJson: { source_text: 'MALICIOUS' }
      })
    });
    const cloned = await cloneResponse.json();
    assert.equal(cloned.parent_id, saved.id);
    assert.equal(cloned.version, 2);
    assert.equal(cloned.generation_params.note, 'clone note');
    assert.notEqual(cloned.canonical_json.source_text, 'MALICIOUS');

    const libraryResponse = await fetch(`${baseUrl}/api/library`);
    const libraryPayload = await libraryResponse.json();
    assert.equal(libraryPayload.records.length, 2);
  });
});

test('render endpoint applies variant selection', async () => {
  await withServer(async (baseUrl) => {
    const renderResponse = await fetch(`${baseUrl}/api/prompts/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceText: '白色跑鞋主图，柔光，高级感',
        selectedModels: ['flux'],
        variantSelection: { lighting: 0 },
        canonicalJson: {
          source_text: '白色跑鞋主图，柔光，高级感',
          subject: { name: 'running shoes', category: 'product', attributes: ['white'] },
          lighting: { base: 'soft diffused studio lighting', variants: ['custom bright light', 'custom light 2', 'custom light 3'] },
          mood: { base: 'clean and trustworthy', variants: ['m1', 'm2', 'm3'] }
        }
      })
    });
    const payload = await renderResponse.json();
    assert.match(payload.renderedPrompts.flux.positive, /custom bright light/);
  });
});
