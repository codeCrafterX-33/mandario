// Copied, with its release-specific inventory, into .next/mandario-private.
// Keep this runtime check independent of the source tree, npm packages and credentials.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function assertMountSupported(inventory, env = process.env) {
  if (env.MANDARIO_MEDIA_TARGET && !['mounted','function-only'].includes(env.MANDARIO_MEDIA_TARGET)) throw new Error('MANDARIO_MEDIA_TARGET must be mounted or function-only.');
  if (inventory.files.length && (env.VERCEL === '1' || env.MANDARIO_MEDIA_TARGET === 'function-only')) {
    throw new Error(`${inventory.files.length} exam recordings need a private filesystem mount. This function-only target cannot package it. Register those recordings in authenticated cloud storage before deploying here.`);
  }
}

export async function verifyRecordings(inventory, root, hash = false) {
  for (const file of inventory.files) {
    const { relative, bytes, sha256 } = file;
    if (!/^[a-z0-9][a-z0-9-]*\/listening\.mp3$/.test(relative) || !Number.isSafeInteger(bytes) || bytes <= 0 || !/^[a-f0-9]{64}$/.test(sha256)) throw new Error('Invalid private recording inventory.');
    const filename = path.join(root, relative);
    const info = await stat(filename).catch(() => null);
    if (!info?.isFile() || info.size !== bytes) throw new Error(`Missing or incomplete exam recording: ${relative}. Install this release’s private recording pack on the runtime mount.`);
    if (hash) {
      const digest = createHash('sha256');
      for await (const chunk of createReadStream(filename)) digest.update(chunk);
      if (digest.digest('hex') !== sha256) throw new Error(`Exam recording checksum mismatch: ${relative}`);
    }
  }
}

export async function privateMount(root, cwd = process.cwd()) {
  // Resolve existing symlinks too. An otherwise private-looking directory must not publish the sidecar.
  async function actual(p) {
    try { return await realpath(p); }
    catch (error) { if (error.code !== 'ENOENT') throw error; return path.join(await actual(path.dirname(p)), path.basename(p)); }
  }
  const real = await actual(root);
  for (const dir of ['public', '.next/static']) {
    const rel = path.relative(await actual(path.resolve(cwd, dir)), real);
    if (rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel))) throw new Error('Exam media must be outside public asset directories.');
  }
  return real;
}

if (process.argv[1] && import.meta.url === pathToFileURL(await realpath(process.argv[1])).href) {
  try {
    const inventory = JSON.parse(await readFile(new URL('./recordings.json', import.meta.url), 'utf8'));
    assertMountSupported(inventory);
    const { examRecordingRoot } = await import('./exam-recording-root.mjs');
    await verifyRecordings(inventory, await privateMount(examRecordingRoot()), process.argv.includes('--hash'));
    console.log(`Exam audio: ${inventory.files.length} private recordings verified; ${inventory.cloudCount} authenticated cloud references.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
