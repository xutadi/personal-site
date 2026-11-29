import { copyFile, lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { matchesGlob, posix } from 'node:path';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const endpoint = 'https://xutadi-guestbook.xutadi-personal-site.workers.dev/api/notes';
const rules = (await readFile(new URL('.assetsignore', root), 'utf8'))
  .split(/\r?\n/).filter((line) => line && !line.startsWith('#'));

// Keep the Pages package scoped to the same explicit allowlist as Workers.
if (rules[0] !== '/*' || rules.slice(1).some((rule) => !/^!?\/[\w.*/-]+$/.test(rule))) {
  throw new Error('Unsupported .assetsignore rules for the Pages build');
}
const directories = rules.filter((rule) => rule.startsWith('!/') && rule.endsWith('/'))
  .map((rule) => rule.slice(2, -1));
const files = new Set();
for (const directory of ['', ...directories]) {
  const sourceDirectory = new URL(directory ? `${directory}/` : './', root);
  if (!(await lstat(sourceDirectory)).isDirectory()) throw new Error(`Invalid asset directory: ${directory}`);
  for (const entry of await readdir(sourceDirectory, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = posix.join(directory, entry.name);
    const rule = rules.findLast((rule) => matchesGlob(`/${path}`, rule.replace(/^!/, '')));
    if (rule?.startsWith('!')) files.add(path);
  }
}

for (const required of ['index.html', 'guestbook.html', 'content.js']) {
  if (!files.has(required)) throw new Error(`Missing public file: ${required}`);
}

await rm(output, { recursive: true, force: true });
for (const path of files) {
  const source = new URL(path, root);
  const target = new URL(path, output);
  await mkdir(new URL('./', target), { recursive: true });
  if (path === 'content.js') {
    const sourceContent = await readFile(source, 'utf8');
    await writeFile(target, `${sourceContent}\nwindow.siteContent.guestbookEndpoint = ${JSON.stringify(endpoint)};\n`);
  } else {
    await copyFile(source, target);
  }
}

console.log(`Built ${files.size} public files in dist/.`);
