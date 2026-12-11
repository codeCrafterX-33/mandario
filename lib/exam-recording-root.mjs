import path from 'node:path';

// This is a private server mount, never a URL or a browser-visible asset path.
export function examRecordingRoot(cwd = process.cwd(), configured = process.env.MANDARIO_EXAM_MEDIA_ROOT) {
  if (!configured) return path.resolve(cwd, 'storage/exams');
  if (!path.isAbsolute(configured)) throw new Error('MANDARIO_EXAM_MEDIA_ROOT must be an absolute private filesystem path.');
  const root = path.resolve(configured);
  for (const dir of ['public', '.next/static']) {
    const relative = path.relative(path.resolve(cwd, dir), root);
    if (relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) {
      throw new Error('The exam recording mount cannot be inside a public asset directory.');
    }
  }
  return root;
}
