import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_LIBRARY_FILE = 'prompt-library.json';

async function ensureJsonFile(filePath) {
  await mkdir(path.dirname(filePath), { recursive: true });

  try {
    await readFile(filePath, 'utf8');
  } catch {
    await writeFile(filePath, '[]', 'utf8');
  }
}

function createId() {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `prompt_${timestamp}_${suffix}`;
}

export class PromptLibraryStore {
  constructor({ rootDir }) {
    this.filePath = path.join(rootDir, DEFAULT_LIBRARY_FILE);
  }

  async listRecords() {
    await ensureJsonFile(this.filePath);
    const records = JSON.parse(await readFile(this.filePath, 'utf8'));
    return records.sort((left, right) => right.created_at.localeCompare(left.created_at));
  }

  async saveRecord({ sourceText, canonicalJson, renderedPrompts, generationParams = {}, images = [], tags = [], version = 1, parentId = null }) {
    const records = await this.listRecords();
    const record = {
      id: createId(),
      source_text: sourceText,
      canonical_json: canonicalJson,
      rendered_prompts: renderedPrompts,
      generation_params: generationParams,
      images,
      tags,
      created_at: new Date().toISOString(),
      version,
      parent_id: parentId
    };

    records.unshift(record);
    await writeFile(this.filePath, JSON.stringify(records, null, 2), 'utf8');
    return record;
  }

  async getRecord(id) {
    const records = await this.listRecords();
    return records.find((record) => record.id === id) ?? null;
  }

  async cloneRecord(id, overrides = {}) {
    const records = await this.listRecords();
    const source = records.find((record) => record.id === id);

    if (!source) {
      return null;
    }

    const cloned = {
      id: createId(),
      source_text: source.source_text,
      canonical_json: source.canonical_json,
      rendered_prompts: source.rendered_prompts,
      generation_params: {
        ...source.generation_params,
        ...(typeof overrides.generation_params?.note === 'string' ? { note: overrides.generation_params.note } : {})
      },
      images: Array.isArray(overrides.images) ? overrides.images : source.images,
      tags: Array.isArray(overrides.tags) ? overrides.tags : source.tags,
      created_at: new Date().toISOString(),
      version: Number(source.version ?? 1) + 1,
      parent_id: source.id
    };

    records.unshift(cloned);
    await writeFile(this.filePath, JSON.stringify(records, null, 2), 'utf8');
    return cloned;
  }
}
