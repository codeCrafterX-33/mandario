"""Extract question-aligned source text for reviewed, post-submission explanations.

This prepares private working data only; it never writes the database or publishes
unreviewed translations. Generated review text is checked separately before bundling.
"""
import json
import re
import subprocess
from pathlib import Path
import pymupdf
from pypinyin import pinyin, Style

P = Path(__file__).resolve().parents[1]
R = Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')
SOURCES = {}
TRANSCRIPTS = {}
for r in json.loads((P / 'docs/hsk134-audit/hsk1-source-map.json').read_text()):
    SOURCES[r['code']] = R / 'HSK1级真题 34套' / r['sourceFolder'] / r['questionPdf']
s = json.loads((P / 'docs/hsk2-audit/source-map.json').read_text())
for r in s['sets']:
    if r.get('paper'):
        SOURCES[r['code']] = Path(s['source_root']) / r['paper']
        TRANSCRIPTS[r['code']] = [Path(s['source_root']) / name for name in r.get('transcripts', [])]
for r in json.loads((P / 'docs/hsk134-audit/hsk34-source-map.json').read_text()):
    SOURCES[r['code']] = R / f"HSK{r['level']}级真题 32套" / r['folder'] / r['questionPdf']


def read(path, force=False):
    if path.suffix.lower() == '.doc':
        text = subprocess.check_output(['textutil', '-convert', 'txt', '-stdout', str(path)]).decode()
        return text if force or re.search(r'听\s*力\s*(?:材\s*料|文\s*本|原\s*文)', text) else ''
    with pymupdf.open(path) as doc:
        pages = [page.get_text() for page in doc]
    start = next((i for i, text in enumerate(pages) if re.search(r'听\s*力\s*(?:材\s*料|文\s*本|原\s*文)', text)), None)
    if start is None:
        return '\n'.join(pages) if force or re.search(r'听力材料|听力文本|听力原文', path.name) else ''
    end = next((i for i in range(start + 1, len(pages)) if re.search(r'(?:试\s*卷|样\s*卷)\s*答\s*案', pages[i])), len(pages))
    return '\n'.join(pages[start:end])


def clean(text):
    text = re.sub(r'(?m)^\s*(?:H\d+[A-D]?|HSK\s*\d*)\s*[-－–]\s*\d+\s*$', '', text)
    text = re.sub(r'听力考试现在结束[。．]?[^\n]*', '', text)
    text = re.sub(r'(?m)^\s*-\s*PAGE\s+\d+\s*-\s*$', '', text)
    text = '\n'.join(line for line in text.splitlines() if not (re.search(r'[a-zA-ZÀ-ɏ]', line) and not re.search(r'[\u4e00-\u9fff]', line) and not re.fullmatch(r'\s*\d+[．.、]\s*', line)))
    text = re.sub(r'(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])', '', text)
    text = re.sub(r'[ \t]+', ' ', text)
    return text.strip()


def parse(text, count):
    text = clean(text)
    result = {}
    matches = list(re.finditer(r'(?m)^\s*(\d{1,2})[．.、]\s*', text))
    for i, m in enumerate(matches):
        n = int(m[1])
        if not 1 <= n <= count:
            continue
        body = text[m.end():matches[i + 1].start() if i + 1 < len(matches) else len(text)]
        body = re.split(r'第[一二三四五]部分|第\s*\d+\s*(?:到|[-－–])\s*\d+\s*题|(?:试卷|样卷)答案|听力考试现在结束', body)[0]
        body = re.split(r'H\d+\s*卷答案|(?:试卷|样卷)答案', body)[0]
        body = re.sub(r'(?m)^\s*[-－]\s*\d+\s*[-－]\s*$', '', body).strip()
        if not re.search(r'[\u4e00-\u9fff]', body):
            continue
        result[n] = body
    # Shared spoken passages in HSK 4 belong to both associated questions.
    groups = list(re.finditer(r'第\s*(\d+)\s*(?:到|[-－–])\s*(\d+)\s*题是根据下面一段话[：:]', text))
    for i, m in enumerate(groups):
        body = text[m.end():groups[i + 1].start() if i + 1 < len(groups) else len(text)]
        qmatches = list(re.finditer(r'(?m)^\s*(\d+)[．.、]\s*', body))
        passage = body[:qmatches[0].start()].strip() if qmatches else ''
        for j, qm in enumerate(qmatches):
            n = int(qm[1])
            if int(m[1]) <= n <= int(m[2]) and passage:
                question = body[qm.end():qmatches[j + 1].start() if j + 1 < len(qmatches) else len(body)].strip()
                question = re.split(r'H\d+\s*卷答案|(?:试卷|样卷)答案', question)[0]
                question = re.sub(r'(?m)^\s*[-－]\s*\d+\s*[-－]\s*$', '', question).strip()
                result[n] = passage + '\n问：' + question
    return result


report, output = [], {}
for manifest in sorted((P / 'content/exams').glob('*/paper.json')):
    paper = json.loads(manifest.read_text())
    code = paper['code']
    if code not in SOURCES:
        continue
    if not re.match(r'^hsk-[1-6]-', paper['slug']):
        continue
    path = SOURCES[code]
    limit = sum(q['section'] == 'LISTENING' for q in paper['questions'])
    candidates = list(dict.fromkeys(TRANSCRIPTS.get(code, []) + [path] + sorted(p for p in path.parent.iterdir() if p.suffix.lower() in ('.pdf', '.doc'))))
    parsed = []
    for candidate in candidates:
        try:
            parsed.append((len(data := parse(read(candidate, candidate in TRANSCRIPTS.get(code, [])), limit)), candidate, data))
        except Exception as error:
            report.append({'code': code, 'source': candidate.name, 'error': str(error)})
    _, selected, transcripts = max(parsed, key=lambda r: r[0], default=(0, path, {}))
    for q in paper['questions']:
        n = q['presentation']['number']
        if q['section'] == 'LISTENING':
            embedded = re.search(r'Listening transcript:\s*(.*)', q['explanation'], re.S)
            chinese = embedded[1].strip() if embedded else transcripts.get(n)
            if not chinese:
                continue
            output[q['id']] = {'section': q['section'], 'chinese': chinese, 'source': str(selected.relative_to(R)), 'options': q['options'], 'correctAnswer': q['correctAnswer']}
    report.append({'code': code, 'listeningQuestions': limit, 'matchedTranscripts': sum(q['id'] in output for q in paper['questions']), 'source': str(selected.relative_to(R))})
(P / 'tmp').mkdir(exist_ok=True)
(P / 'tmp/review-transcript-sources.json').write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')
(P / 'tmp/review-source-coverage.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
print(f'{len(output)} listening transcripts extracted')
for r in report:
    if r.get('matchedTranscripts') != r.get('listeningQuestions'):
        print(r)
