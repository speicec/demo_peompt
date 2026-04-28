import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOTS = ['public', 'scripts', 'src', 'tests'];
const EXCLUDED = new Set(['dist', '.omx', 'library']);

async function collectFiles(root) {
  const entries = await readdir(root, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (EXCLUDED.has(entry.name)) {
      continue;
    }

    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(fullPath));
      continue;
    }

    if (entry.isFile() && fullPath.endsWith('.js')) {
      files.push(fullPath);
    }
  }

  return files;
}

const targets = [];
for (const root of ROOTS) {
  try {
    const info = await stat(root);
    if (info.isDirectory()) {
      targets.push(...await collectFiles(root));
    }
  } catch {
    // ignore missing root
  }
}

for (const target of targets) {
  const result = spawnSync(process.execPath, ['--check', target], { stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log(`Lint succeeded: syntax checked ${targets.length} JavaScript files.`);
