import { buildPromptFromText } from '../../src/services/promptWorkflow.js';
import { writeFile } from 'node:fs/promises';

const sourceText = '帮我生成一张白色跑鞋的电商主图，纯净渐变背景，高级感，柔光棚拍，适合 Flux、SDXL 和 Pony。';
const result = await buildPromptFromText({ sourceText, seed: 12345, now: '2026-04-28T00:00:00.000Z' });
await writeFile('tests/golden/prompt-package.json', JSON.stringify(result, null, 2), 'utf8');
await writeFile('tests/golden/flux-render.json', JSON.stringify(result.renderedPrompts.flux, null, 2), 'utf8');
await writeFile('tests/golden/sdxl-render.json', JSON.stringify(result.renderedPrompts.sdxl, null, 2), 'utf8');
await writeFile('tests/golden/pony-render.json', JSON.stringify(result.renderedPrompts.pony, null, 2), 'utf8');
await writeFile('tests/golden/negative-prompt.txt', `${result.canonicalJson.negative_prompt}\n`, 'utf8');
