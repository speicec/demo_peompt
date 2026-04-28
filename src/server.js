import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPromptFromCanonicalJson, buildPromptFromText, PromptInputError } from './services/promptWorkflow.js';
import { loadLocalEnv, getLlmConfig, isOpenAiCompatibleConfigured } from './services/env.js';
import { PromptLibraryStore } from './services/libraryStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');

function json(response, statusCode, payload) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

async function parseBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function serveStatic(response, fileName, contentType) {
  const filePath = path.join(PUBLIC_DIR, fileName);
  const content = await readFile(filePath, 'utf8');
  response.writeHead(200, { 'Content-Type': contentType });
  response.end(content);
}

function normalizeSavePayload(body, pipelineResult, options = {}) {
  return {
    sourceText: pipelineResult.canonicalJson.source_text,
    canonicalJson: pipelineResult.canonicalJson,
    renderedPrompts: pipelineResult.renderedPrompts,
    generationParams: {
      ...body.generationParams,
      ...pipelineResult.generationParams,
      seed: pipelineResult.generationParams.seed,
      selectedModels: pipelineResult.generationParams.selectedModels,
      variantSelection: pipelineResult.generationParams.variantSelection
    },
    images: Array.isArray(body.images) ? body.images.filter((item) => item && typeof item.path === 'string') : [],
    tags: Array.isArray(body.tags) ? body.tags.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()) : [],
    version: options.version ?? 1,
    parentId: options.parentId ?? null
  };
}

export function createApp({ libraryRoot = path.resolve(process.cwd(), 'library') } = {}) {
  const store = new PromptLibraryStore({ rootDir: libraryRoot });

  return createHttpServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');

    try {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        return json(response, 200, { ok: true });
      }

      if (request.method === 'GET' && url.pathname === '/api/config') {
        const llmConfig = getLlmConfig();
        return json(response, 200, {
          provider: llmConfig.provider,
          model: llmConfig.model || null,
          baseUrl: llmConfig.baseUrl || null,
          configured: isOpenAiCompatibleConfigured()
        });
      }

      if (request.method === 'POST' && url.pathname === '/api/prompts/parse') {
        const body = await parseBody(request);
        const result = await buildPromptFromText(body);
        return json(response, 200, result);
      }

      if (request.method === 'POST' && url.pathname === '/api/prompts/enrich') {
        const body = await parseBody(request);
        const result = buildPromptFromCanonicalJson(body);
        return json(response, 200, result);
      }

      if (request.method === 'POST' && url.pathname === '/api/prompts/render') {
        const body = await parseBody(request);
        const result = buildPromptFromCanonicalJson(body);
        return json(response, 200, result);
      }

      if (request.method === 'POST' && url.pathname === '/api/workflows/generate') {
        const body = await parseBody(request);
        const result = await buildPromptFromText(body);
        return json(response, 200, result);
      }

      if (request.method === 'GET' && url.pathname === '/api/library') {
        return json(response, 200, { records: await store.listRecords() });
      }

      if (request.method === 'GET' && /^\/api\/library\/.+/.test(url.pathname)) {
        const id = decodeURIComponent(url.pathname.split('/').pop());
        const record = await store.getRecord(id);
        return record
          ? json(response, 200, record)
          : json(response, 404, { error: 'Record not found' });
      }

      if (request.method === 'POST' && url.pathname === '/api/library/save') {
        const body = await parseBody(request);
        const rebuilt = buildPromptFromCanonicalJson({
          canonicalJson: body.canonicalJson,
          sourceText: body.sourceText,
          selectedModels: body.generationParams?.selectedModels,
          seed: body.generationParams?.seed,
          variantSelection: body.generationParams?.variantSelection
        });
        const record = await store.saveRecord(normalizeSavePayload(body, rebuilt));
        return json(response, 201, record);
      }

      if (request.method === 'POST' && /^\/api\/library\/.+\/clone$/.test(url.pathname)) {
        const segments = url.pathname.split('/');
        const id = decodeURIComponent(segments[segments.length - 2]);
        const body = await parseBody(request);
        const source = await store.getRecord(id);

        if (!source) {
          return json(response, 404, { error: 'Record not found' });
        }

        const rebuilt = buildPromptFromCanonicalJson({
          canonicalJson: source.canonical_json,
          sourceText: source.source_text,
          selectedModels: source.generation_params?.selectedModels,
          seed: source.generation_params?.seed,
          variantSelection: source.generation_params?.variantSelection
        });
        const record = await store.saveRecord(normalizeSavePayload({
          generationParams: {
            ...source.generation_params,
            ...(typeof body.generationParams?.note === 'string' ? { note: body.generationParams.note } : {})
          },
          images: Array.isArray(body.images) ? body.images : source.images,
          tags: Array.isArray(body.tags) ? body.tags : source.tags
        }, rebuilt, {
          version: Number(source.version ?? 1) + 1,
          parentId: source.id
        }));
        return json(response, 201, record);
      }

      if (request.method === 'GET' && url.pathname === '/app.js') {
        return serveStatic(response, 'app.js', 'text/javascript; charset=utf-8');
      }

      if (request.method === 'GET' && url.pathname === '/styles.css') {
        return serveStatic(response, 'styles.css', 'text/css; charset=utf-8');
      }

      if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
        return serveStatic(response, 'index.html', 'text/html; charset=utf-8');
      }

      return json(response, 404, { error: 'Not found' });
    } catch (error) {
      if (error instanceof PromptInputError) {
        return json(response, 400, { error: error.message });
      }

      return json(response, 500, { error: error.message || 'Unexpected server error' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await loadLocalEnv();
  const port = Number(process.env.PORT || 3000);
  const server = createApp();
  server.listen(port, () => {
    console.log(`Prompt Batch Transform Agent listening on http://localhost:${port}`);
  });
}
