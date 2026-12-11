import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tsImport } from 'tsx/esm/api';
import { examRecordingRoot } from '../lib/exam-recording-root.mjs';
import { assertMountSupported, privateMount, verifyRecordings } from './check-media.mjs';

const json = async file => JSON.parse(await readFile(file, 'utf8'));
async function inventory() {
  const cloud = await json('content/exam-cloud-media.json');
  const local = await json('content/exam-local-recordings.json');
  const files = []; let cloudCount = 0;
  const { registeredExamRecordings } = await tsImport('../lib/exam-media.ts', import.meta.url);
  const papers = registeredExamRecordings();
  for (const { slug, directory:code } of papers) {
    const paper = await json(path.join('content/exams',code,'paper.json'));
    const url = paper.paperConfig?.audioUrl;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(code) || !paper.code || paper.code.toLowerCase() !== code ||
        paper.slug !== slug || url !== `/api/exam-media/${slug}/listening.mp3`) {
      throw new Error(`Unexpected exam audio registration for ${code}.`);
    }
    if (Object.hasOwn(cloud,url)) {
      const entry=cloud[url];
      if (!entry.publicId || entry.resourceType !== 'video' || entry.format !== 'mp3' || !Number.isSafeInteger(entry.version) || entry.version <= 0 || !Number.isSafeInteger(entry.bytes) || entry.bytes <= 0) throw new Error(`Incomplete authenticated cloud entry for ${code}.`);
      cloudCount++;
    } else {
      const relative = `${code}/listening.mp3`;
      const entry = local[relative];
      if (!entry || !Number.isSafeInteger(entry.bytes) || entry.bytes <= 0 || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error(`No private recording or valid cloud reference registered for ${code}.`);
      files.push({relative, bytes:entry.bytes, sha256:entry.sha256});
    }
  }
  if (!papers.length) throw new Error('No registered exam papers.');
  return {version:1,cloudCount,files};
}

try {
  const [command, arg] = process.argv.slice(2);
  const plan = await inventory();
  if (command === 'artifact') {
    assertMountSupported(plan);
    const out = path.resolve(arg || '.next/mandario-private');
    await mkdir(out,{recursive:true});
    await writeFile(path.join(out,'recordings.json'),JSON.stringify(plan));
    await copyFile(new URL('./check-media.mjs', import.meta.url),path.join(out,'check-media.mjs'));
    await copyFile(new URL('../lib/exam-recording-root.mjs', import.meta.url),path.join(out,'exam-recording-root.mjs'));
  } else if (command === 'release-check') {
    assertMountSupported(plan);
    if (plan.files.length && !process.env.MANDARIO_EXAM_MEDIA_ROOT) throw new Error('Set MANDARIO_EXAM_MEDIA_ROOT to the private, mounted recordings directory before releasing. A build checkout is not a runtime mount.');
    await verifyRecordings(plan, await privateMount(examRecordingRoot()));
  } else if (command === 'pack' && arg) {
    const source = await privateMount(examRecordingRoot());
    const dest = await privateMount(path.resolve(arg));
    await verifyRecordings(plan,source,true);
    // Refuse to overwrite an existing deployment, including the source directory.
    await mkdir(dest,{mode:0o700});
    for (const {relative} of plan.files) {
      const target = path.join(dest,relative);
      await mkdir(path.dirname(target),{recursive:true, mode:0o700});
      await copyFile(path.join(source,relative),target,constants.COPYFILE_EXCL|constants.COPYFILE_FICLONE);
    }
    await verifyRecordings(plan,dest,true);
  } else throw new Error('Use artifact [output], release-check, or pack <new-private-directory>.');
  console.log(`Exam audio: ${plan.files.length} private recordings; ${plan.cloudCount} authenticated cloud references (${command}).`);
} catch (error) { console.error(error.message); process.exitCode=1; }
