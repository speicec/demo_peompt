import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const rootDistDir = path.resolve('dist');
const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const buildDir = path.join(rootDistDir, `build-${stamp}`);

await mkdir(buildDir, { recursive: true });
await cp('public', path.join(buildDir, 'public'), { recursive: true });
await cp('src', path.join(buildDir, 'src'), { recursive: true });
await writeFile(path.join(buildDir, 'package.json'), await readFile('package.json', 'utf8'), 'utf8');
await writeFile(
  path.join(buildDir, 'README.txt'),
  'Run `node src/server.js` from this build directory to start the packaged app.',
  'utf8'
);
await writeFile(path.join(rootDistDir, 'latest.txt'), buildDir, 'utf8');
console.log(`Build succeeded: ${buildDir}`);
