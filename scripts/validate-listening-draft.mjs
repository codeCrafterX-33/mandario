import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function loadListeningLessons(root = '.') {
  return [1, 2, 3, 4].flatMap(level => {
    const dir = path.join(root, `content/course/hsk-${level}/lessons`);
    return existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(path.join(dir, f), 'utf8'))) : [];
  });
}
const hanzi = text => [...text.matchAll(/[\u3400-\u9fff]/gu)].map(m => m[0]);
const terms = text => new Set((text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(w => !['what','when','where','with','from','they','this','that','does','their','after','before'].includes(w)));
/** Lexical warnings require an author review; neither character overlap nor grammar markers prove comprehension. */
export function validateListeningDraft(episode, lessons = []) {
  const errors = [], warnings = [];
  const lesson = lessons.find(l => l.slug === (episode.vocabularyThrough ?? episode.prerequisite));
  if (!lesson) errors.push('Unknown vocabulary ceiling or prerequisite lesson.');
  if (lesson && episode.trackId && lesson.trackId !== episode.trackId) errors.push('Vocabulary ceiling must belong to the episode track.');
  if (episode.prerequisite && !lessons.some(l => l.slug === episode.prerequisite)) errors.push('Unknown linked lesson.');
  if (!Array.isArray(episode.lines) || !episode.lines.length || episode.lines.some(l => !Array.isArray(l) || l.length < 4 || l.slice(0, 4).some(v => typeof v !== 'string' || !v.trim()))) errors.push('Every turn needs speaker, Chinese, pinyin and English.');
  if (!Array.isArray(episode.questions) || !episode.questions.length) errors.push('At least one question is required.');
  if (errors.some(e => e.startsWith('Every turn') || e.startsWith('At least'))) return { errors, warnings };
  for (const [i, q] of (episode.questions ?? []).entries()) {
    if (!q || typeof q !== 'object') { errors.push(`Question ${i + 1}: missing question.`); continue; }
    if (!q.prompt || !Array.isArray(q.options) || q.options.length < 2 || q.options.some(o => typeof o !== 'string' || !o.trim()) || new Set(q.options).size !== q.options.length || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length || !Number.isInteger(q.line) || q.line < 0 || q.line >= (episode.lines?.length ?? 0)) errors.push(`Question ${i + 1}: invalid options, answer or evidence line.`);
    const title = terms(episode.title ?? ''), correct = terms(q.options?.[q.answer] ?? '');
    if ([...correct].some(t => title.has(t))) warnings.push(`Question ${i + 1}: title overlaps the correct option; check for an answer leak.`);
  }
  const text = (episode.lines ?? []).map(l => l[1] ?? '').join('');
  const level = Number((episode.trackId ?? lesson?.trackId ?? 'hsk-1').split('-')[1]);
  const band = Math.min(2, Math.floor(((lesson?.number ?? 1) - 1) / 4));
  const bounds = ({1:[[85,120],[120,160],[155,200]],2:[[190,240],[240,300],[280,350]],3:[[320,400],[380,470],[450,550]]})[level]?.[band] ?? [85,550];
  const length = hanzi(text).length;
  if (length < bounds[0] || length > bounds[1]) warnings.push(`Length ${length} hanzi; recommended ${bounds.join('–')} for this lesson band.`);
  const cumulative = lessons.filter(l => Number(l.trackId?.split('-')[1]) < level || l.trackId === lesson?.trackId && l.number <= lesson.number);
  const words = [...new Set(cumulative.flatMap(l => (l.words ?? []).map(w => w.hanzi)))].filter(Boolean).sort((a,b) => b.length-a.length);
  let unmatched = text;
  for (const word of words) unmatched = unmatched.split(word).join(' ');
  const unknownCharacters = [...new Set(hanzi(unmatched))];
  if (unknownCharacters.length) warnings.push(`Unmatched cumulative vocabulary characters: ${unknownCharacters.join(' ')}. Review names, compounds and untaught words manually.`);
  const grammar = cumulative.flatMap(l => (l.grammar ?? []).map(g => g.title ?? g.pattern ?? '')).filter(Boolean);
  const grammarMarkers = (lesson?.grammar ?? []).map(g => {
    const markers = (g.title ?? '').match(/[\u3400-\u9fff]+/gu) ?? [];
    return { title: g.title, markers, present: markers.filter(m => text.includes(m)), missing: markers.filter(m => !text.includes(m)) };
  });
  warnings.push('Grammar coverage needs manual semantic review; available lesson grammar is included in the report.');
  return { errors, warnings, hanzi: length, lesson: lesson?.slug, cumulativeVocabularyCount: words.length, unknownCharacters, availableGrammar: grammar, grammarMarkers };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!files.length) { console.error('Pass draft JSON paths. --strict treats review warnings as failures.'); process.exitCode = 1; }
  const lessons = loadListeningLessons();
  for (const file of files) {
    const result = validateListeningDraft(JSON.parse(readFileSync(file, 'utf8')), lessons);
    console.log(JSON.stringify({file, ...result}, null, 2));
    if (result.errors.length || process.argv.includes('--strict') && result.warnings.length > 1) process.exitCode = 1;
  }
}
