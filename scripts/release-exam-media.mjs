import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tsImport } from 'tsx/esm/api';
import { fileURLToPath } from 'node:url';
import { examRecordingRoot, isExamMediaFilename } from '../lib/exam-recording-root.mjs';
import { assertMountSupported, privateMount, verifyRecordings } from '../lib/check-exam-media.mjs';

const json = async file => JSON.parse(await readFile(file, 'utf8'));
async function inventory() {
  const cloud = await json('content/exam-cloud-media.json');
  const recordings = await json('content/exam-local-recordings.json');
  const images = await json('content/exam-local-images.json');
  const files = new Map(), cloudUrls = new Set(), displayedImages = new Set();
  const options={parentURL:import.meta.url, tsconfig:fileURLToPath(new URL('../tsconfig.json',import.meta.url))};
  const { registeredExamRecordings } = await tsImport('../lib/exam-media.ts',options);
  const { mapStoredQuestions } = await tsImport('../lib/exam-questions.ts',options);
  const papers = registeredExamRecordings();
  const bySlug = new Map(papers.map(({slug,directory})=>[slug,directory]));

  function register(url) {
    const [,api,route,slug,file,...extra] = url.split('/');
    if (!url.startsWith('/') || api !== 'api' || route !== 'exam-media' || !bySlug.has(slug) || extra.length || !isExamMediaFilename(file)) throw new Error(`Unregistered exam media reference: ${url}`);
    if (cloudUrls.has(url)) return;
    const audio = file === 'listening.mp3', relative = `${bySlug.get(slug)}/${file}`;
    if (files.has(relative)) return;
    if (Object.hasOwn(cloud,url)) {
      const entry=cloud[url];
      const typeOK = audio ? entry.resourceType === 'video' && entry.format === 'mp3' : (!entry.resourceType || entry.resourceType === 'image') && entry.format === 'webp';
      if (!entry.publicId || !typeOK || !Number.isSafeInteger(entry.version) || entry.version <= 0 || !Number.isSafeInteger(entry.bytes) || entry.bytes <= 0) throw new Error(`Incomplete authenticated cloud entry: ${url}`);
      cloudUrls.add(url);
    } else {
      const entry=(audio ? recordings : images)[relative];
      if (!entry || !Number.isSafeInteger(entry.bytes) || entry.bytes <= 0 || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error(`No private asset or valid cloud reference registered for ${url}.`);
      files.set(relative,{relative,bytes:entry.bytes,sha256:entry.sha256});
    }
  }
  function refs(presentation) {
    return [presentation?.imageUrl,...(presentation?.imageUrls??[]),...(presentation?.exampleImages??[]),...(presentation?.optionImages??[])].filter(Boolean);
  }
  for (const {slug,directory:code} of papers) {
    const paper = await json(path.join('content/exams',code,'paper.json'));
    const audio = paper.paperConfig?.audioUrl;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(code) || !paper.code || paper.code.toLowerCase() !== code || paper.slug !== slug || audio !== `/api/exam-media/${slug}/listening.mp3` || !Array.isArray(paper.questions)) throw new Error(`Unexpected exam registration for ${code}.`);
    register(audio);
    const stored = paper.questions.map(q=>({...q,pinyin:null,englishTranslation:null,audioUrl:null,...Object.fromEntries([...('ABCDEF')].map((letter,i)=>['option'+letter,q.options[i]??'']))}));
    // Retained raw references are needed for historical/edited attempt snapshots. The
    // projection may replace them with new example/choice/cropped images seen today.
    for (const question of stored) for (const url of refs(question.presentation)) register(url);
    for (const question of mapStoredQuestions(stored)) for (const url of refs(question.presentation)) {
      register(url); displayedImages.add(url);
    }
  }
  if (!papers.length) throw new Error('No registered exam papers.');
  // Preserve other registered historical images in the mount pack; they are not
  // a reason to block a cloud-only release if all raw and displayed references are covered.
  const directoryToSlug=new Map(papers.map(({slug,directory})=>[directory,slug]));
  const optional=[];
  for (const [relative,entry] of Object.entries(images)) {
    const [code,file,...extra]=relative.split('/');
    if (extra.length || !directoryToSlug.has(code) || !isExamMediaFilename(file) || !file.endsWith('.webp')) throw new Error(`Invalid local image registration: ${relative}`);
    if (!files.has(relative) && !Object.hasOwn(cloud,`/api/exam-media/${directoryToSlug.get(code)}/${file}`)) optional.push({relative,...entry});
  }
  return {version:2,cloudCount:cloudUrls.size,displayedImages:displayedImages.size,files:[...files.values()],optional};
}

try {
  const [command, arg] = process.argv.slice(2);
  const plan = await inventory();
  if (command === 'artifact') {
    assertMountSupported(plan);
    const out = path.resolve(arg || '.next/mandario-private');
    await mkdir(out,{recursive:true});
    await writeFile(path.join(out,'recordings.json'),JSON.stringify(plan));
    await copyFile(new URL('../lib/check-exam-media.mjs', import.meta.url),path.join(out,'check-media.mjs'));
    await copyFile(new URL('../lib/exam-recording-root.mjs', import.meta.url),path.join(out,'exam-recording-root.mjs'));
  } else if (command === 'release-check') {
    assertMountSupported(plan);
    if (plan.files.length && !process.env.MANDARIO_EXAM_MEDIA_ROOT) throw new Error('Set MANDARIO_EXAM_MEDIA_ROOT to the private, mounted private exam media directory before releasing. A build checkout is not a runtime mount.');
    await verifyRecordings(plan, await privateMount(examRecordingRoot()));
  } else if (command === 'pack' && arg) {
    const source = await privateMount(examRecordingRoot());
    const dest = await privateMount(path.resolve(arg));
    const pack={...plan,files:[...plan.files,...plan.optional]};
    await verifyRecordings(pack,source,true);
    // Refuse to overwrite an existing deployment, including the source directory.
    await mkdir(dest,{mode:0o700});
    for (const {relative} of pack.files) {
      const target = path.join(dest,relative);
      await mkdir(path.dirname(target),{recursive:true, mode:0o700});
      await copyFile(path.join(source,relative),target,constants.COPYFILE_EXCL|constants.COPYFILE_FICLONE);
    }
    await verifyRecordings(pack,dest,true);
  } else throw new Error('Use artifact [output], release-check, or pack <new-private-directory>.');
  console.log(`Exam media: ${plan.files.length} required private assets, ${plan.optional.length} legacy fallbacks; ${plan.cloudCount} authenticated cloud references (${command}).`);
} catch (error) { console.error(error.message); process.exitCode=1; }
