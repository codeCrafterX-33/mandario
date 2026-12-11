import path from 'node:path';

// This is a private server mount, never a URL or a browser-visible asset path.
export function examRecordingRoot(cwd = process.cwd(), configured = process.env.MANDARIO_EXAM_MEDIA_ROOT) {
  if (!configured) return path.resolve(cwd, 'storage/exams');
  if (!path.isAbsolute(configured)) throw new Error('MANDARIO_EXAM_MEDIA_ROOT must be an absolute private filesystem path.');
  const root = path.resolve(configured);
  for (const dir of ['public', '.next/static']) {
    const relative = path.relative(path.resolve(cwd, dir), root);
    if (relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) {
      throw new Error('The exam media mount cannot be inside a public asset directory.');
    }
  }
  return root;
}

const allowedFile = /^(?:listening\.mp3|(?:listening|reading|writing)-(?:choice-[1-9]\d{0,2}-[a-f]|page-[1-9]\d?|question-[1-9]\d{0,2}-[1-9]|example-[1-9]\d?)\.webp|q(?:[1-9]|[1-5]\d|60)\.webp|l11-[0-5]\.webp|l16-[0-4]\.webp|r36-[0-5]\.webp)$/;
export function isExamMediaFilename(file) { return typeof file === 'string' && allowedFile.test(file); }
