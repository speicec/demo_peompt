import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ENV_FILES = ['.env.local', '.env'];
let loaded = false;

function assignIfMissing(key, value) {
  if (!process.env[key] && value !== undefined) {
    process.env[key] = value;
  }
}

function parseEnvText(text) {
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const separator = line.indexOf('=');
    if (separator <= 0) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    assignIfMissing(key, value);
  }
}

export async function loadLocalEnv() {
  if (loaded) {
    return;
  }

  for (const relativePath of ENV_FILES) {
    try {
      const filePath = path.resolve(process.cwd(), relativePath);
      const text = await readFile(filePath, 'utf8');
      parseEnvText(text);
    } catch {
      // ignore missing env files
    }
  }

  loaded = true;
}

export function getLlmConfig() {
  return {
    provider: process.env.LLM_PROVIDER || 'heuristic',
    apiKey: process.env.OPENAI_API_KEY || '',
    baseUrl: process.env.OPENAI_BASE_URL || '',
    model: process.env.OPENAI_MODEL || ''
  };
}

export function isOpenAiCompatibleConfigured() {
  const config = getLlmConfig();
  return config.provider === 'openai-compatible' && Boolean(config.apiKey && config.baseUrl && config.model);
}
