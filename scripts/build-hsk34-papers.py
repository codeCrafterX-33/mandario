"""Build audited listening/reading practice manifests from the supplied legacy papers."""
import itertools
import json
import math
import pathlib
import re
import hashlib

ROOT = pathlib.Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')
PROJECT = pathlib.Path(__file__).resolve().parents[1]
inventory = json.loads((PROJECT / 'docs/hsk134-audit/inventory.json').read_text())
audio_rows = json.loads((PROJECT / 'docs/hsk134-audit/hsk34-audio.json').read_text())
audio = {(r['level'], r['folder']): r for r in audio_rows}
pdfs = {r['path']: r for name in ('/tmp/mandario-hsk13-pdfs.jsonl', '/tmp/mandario-hsk4-pdfs.jsonl') for r in map(json.loads, open(name))}
PERMUTATIONS = [''.join(x) for x in itertools.permutations('ABC')]


def source_text(path):
    if path.suffix.lower() == '.pdf':
        pages = pdfs[str(path)]['pages']
        start = next((i for i, p in enumerate(pages) if re.search(r'卷答案|样卷答案', p['text'])), None)
        return '\n'.join(p['text'] for p in pages[start:start + 2]) if start is not None else ''
    converted = pathlib.Path('/tmp/mandario-doc-keys') / (path.stem + '.txt')
    return converted.read_text(errors='replace') if converted.exists() else ''


def question_pages(record, base, limit):
    candidates = []
    for file in record['files']:
        if file['kind'] != 'pdf' or '答案' in file['name'] or '听力' in file['name'] or 'scripts' in file['name']:
            continue
        pdf = pdfs[str(base / file['name'])]
        pages = pdf['pages']
        stop = next((i for i, p in enumerate(pages) if re.search(r'卷听力材料|卷答案|样卷答案', p['text'])), len(pages))
        pages = pages[:stop]
        first_range = 5 if limit == 70 else 10
        first = next((i for i, page in enumerate(pages)
                      if re.search(r'一\s*、\s*听\s*力', page['text'])
                      and re.search(rf'第\s*1\s*[-－–]\s*{first_range}\s*题', page['text'])
                      and re.search(r'(?<!\d)1[．.、]', page['text'])), None)
        if first is None:
            continue
        last = next((i for i, page in enumerate(pages[first + 1:], first + 1)
                     if re.search(r'三\s*、\s*书\s*写', page['text'])), len(pages))
        pages = pages[first:last]
        positions = {}
        for page in pages:
            for n in re.findall(r'(?<!\d)(\d{1,3})[．.、]', page['text']):
                if 1 <= int(n) <= limit:
                    positions.setdefault(int(n), [page['number']])
        # Larger complete paper wins; ties favor the shorter, question-only source.
        candidates.append((len(positions), -len(pages), file['name'], pages, positions))
    if not candidates:
        raise ValueError('No question PDF')
    _, _, name, pages, positions = max(candidates)
    if len(positions) < limit - 5:
        raise ValueError(f'Incomplete question PDF: {name} ({len(positions)}/{limit})')
    # Combined questions (e.g. 79-80) are on the same page. A missing number
    # inherits only the immediately preceding numbered question's page.
    for n in range(1, limit + 1):
        if n not in positions:
            if limit == 85 and n in (80, 82, 84) and n - 1 in positions:
                positions[n] = positions[n - 1]
            else:
                raise ValueError(f'Question {n} has no source page in {name}')
    return name, pages, positions


def option_count(level, n):
    if level == 3:
        return 2 if 11 <= n <= 20 else 6 if n <= 10 or 41 <= n <= 60 else 3
    return 2 if n <= 10 else 6 if 46 <= n <= 55 else 4


records = []
for row in inventory:
    level, folder = row['level'], row['folder']
    if level not in (3, 4) or not row['textKeyCandidates']:
        continue
    sound = audio.get((level, folder))
    if level == 4 and folder == '41002':
        alternate = ROOT / 'HSK4级真题 32套' / folder / 'HSK4 - H41002.mp3'
        sound = {**sound, 'selectedAudio': alternate.name,
                 'audioSha256': hashlib.sha256(alternate.read_bytes()).hexdigest(),
                 'audioDecode': 'OK'}
    if not sound or sound['audioDecode'] != 'OK' or not sound['selectedAudio'] or (level == 4 and folder == '41110'):
        continue
    code = 'H' + re.match(r'\d+(?:[A-D])?', folder).group()
    limit = 70 if level == 3 else 85
    base = ROOT / f'HSK{level}级真题 32套' / folder
    keys = []
    for name in row['textKeyCandidates']:
        text = source_text(base / name)
        answers = {int(n): a for n, a in re.findall(r'(?<!\d)(\d{1,3})\s*[．.、]\s*([ABC]{3}|[A-F√×])(?=\s|$)', text) if 1 <= int(n) <= limit}
        keys.append((len(answers), name, answers))
    count, answer_file, answers = max(keys)
    if count != limit or set(answers) != set(range(1, limit + 1)):
        raise ValueError(f'{code}: incomplete key {count}/{limit}')
    question_file, pages, positions = question_pages(row, base, limit)
    slug = f'hsk-{level}-{code.lower()}'
    questions = []
    for n in range(1, limit + 1):
        section = 'LISTENING' if n <= (40 if level == 3 else 45) else 'READING'
        symbol = answers[n]
        if level == 4 and 56 <= n <= 65:
            options = PERMUTATIONS
            answer = symbol
        elif option_count(level, n) == 2:
            options = ['√ True', '× False']
            answer = 'A' if symbol == '√' else 'B' if symbol == '×' else '?'
        else:
            options = list('ABCDEF'[:option_count(level, n)])
            answer = symbol
        if answer not in 'ABCDEF'[:len(options)] and not (level == 4 and 56 <= n <= 65):
            raise ValueError(f'{code} Q{n}: invalid key {symbol}')
        if level == 4 and 56 <= n <= 65 and answer not in PERMUTATIONS:
            raise ValueError(f'{code} Q{n}: invalid order {symbol}')
        if level == 4 and 56 <= n <= 65:
            answer = chr(65 + options.index(symbol))
        prefix = section.lower()
        image_pages = sorted(set(positions[n]))
        questions.append({
            'id': f'{code.lower()}-q{n:02d}', 'section': section,
            'questionText': f'Question {n}: {"Listen and " if section == "LISTENING" else "Read and "}{"arrange A, B, and C in the correct order." if level == 4 and 56 <= n <= 65 else "choose the answer shown in the original paper."}',
            'options': options, 'correctAnswer': answer,
            'explanation': f'Source answer key: {symbol} ({code}).',
            'presentation': {'number': n, 'part': f'{section.title()} · Original paper',
                             'imageUrls': [f'/api/exam-media/{slug}/{prefix}-page-{p}.webp' for p in image_pages]},
        })
    listening = math.ceil(sound['audioDurationSeconds']) + 5
    manifest = {'code': code, 'slug': slug, 'title': f'HSK {level} · {code} Listening and Reading Practice',
                'paperConfig': {'code': code, 'audioUrl': f'/api/exam-media/{slug}/listening.mp3',
                                'listeningSeconds': listening, 'transferSeconds': 300,
                                'readingSeconds': 1800 if level == 3 else 2400}, 'questions': questions}
    target = PROJECT / 'content/exams' / code.lower()
    target.mkdir(exist_ok=True)
    (target / 'paper.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    records.append({'level': level, 'code': code, 'folder': folder, 'questionPdf': question_file,
                    'answerFile': answer_file, 'audio': sound['selectedAudio'],
                    'audioSha256': sound['audioSha256'], 'audioDurationSeconds': sound['audioDurationSeconds'],
                    'pages': sorted({p for values in positions.values() for p in values}),
                    'answers': [answers[n] for n in range(1, limit + 1)]})
target = PROJECT / 'docs/hsk134-audit/hsk34-source-map.json'
target.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n')
print(f'Built {len(records)} HSK 3/4 manifests')
