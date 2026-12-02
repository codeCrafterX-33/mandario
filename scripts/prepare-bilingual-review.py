"""Prepare all imported HSK post-submission source units for offline translation."""
import json
import re
from collections import defaultdict
from pathlib import Path
import pymupdf
from pypinyin import lazy_pinyin, Style

P = Path(__file__).resolve().parents[1]
R = Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')
s = json.loads((P / 'docs/hsk2-audit/source-map.json').read_text())
paths = {r['code']: Path(s['source_root']) / r['paper'] for r in s['sets'] if r.get('paper')}
for r in json.loads((P / 'docs/hsk134-audit/hsk34-source-map.json').read_text()):
    paths[r['code']] = R / f"HSK{r['level']}级真题 32套" / r['folder'] / r['questionPdf']
for r in json.loads((P / 'docs/hsk134-audit/hsk1-source-map.json').read_text()):
    paths[r['code']] = R / 'HSK1级真题 34套' / r['sourceFolder'] / r['questionPdf']
native_listening = json.loads((P / 'content/hsk2-native-listening-choices.json').read_text())
ocr_path = P / 'tmp/review-ocr.json'
ocr = json.loads(ocr_path.read_text()) if ocr_path.exists() else {}
transcripts = json.loads((P / 'tmp/review-transcript-sources.json').read_text())
for file in (P / 'content/review-sources').glob('*-transcript.json'):
    code = file.name.removesuffix('-transcript.json')
    for number, text in json.loads(file.read_text())['questions'].items():
        transcripts[f'{code}-q{int(number):02}'] = {'chinese': text, 'source': f'{code.upper()} listening.mp3 (automatic transcription)', 'machineTranscript': True}
transcripts.update(json.loads((P / 'content/review-sources/hsk1-scanned-transcripts.json').read_text()))
scanned_reading = json.loads((P / 'content/review-sources/hsk1-scanned-reading.json').read_text())
scanned_pages = json.loads((P / 'tmp/scanned-question-pages.json').read_text())
crops = defaultdict(list)
for name in ['docs/hsk2-audit/question-crops.json'] + [f'docs/hsk134-audit/hsk{level}-question-crops.json' for level in (1, 3, 4)]:
    for row in json.loads((P / name).read_text()):
        crops[row['questionId']].append(row)


def chinese_text(page, region):
    rect = pymupdf.Rect([v * (page.rect.width if i % 2 == 0 else page.rect.height) for i, v in enumerate(region)])
    text = page.get_text(clip=rect, sort=True)
    lines = []
    for line in text.splitlines():
        line = line.strip().replace('\ufffd', '')
        # Printed romanization occupies its own text lines. Keep Chinese,
        # printed choice labels, numbers, punctuation, and blanks.
        if not line or (re.search(r'[a-zA-ZÀ-ɏ]', line) and not re.search(r'[\u4e00-\u9fff]', line) and not re.fullmatch(r'[A-F][．.、]?', line)):
            continue
        lines.append(line)
    text = re.sub(r'^\d+[．.、]\s*', '', '\n'.join(lines)).strip()
    return re.sub(r'(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])', '', text)


def choices(text):
    labels = list(re.finditer(r'(?<![A-Z])([A-F])[．.、]?(?=\s|[\u4e00-\u9fff])', text))
    return {m[1]: text[m.end():labels[i + 1].start() if i + 1 < len(labels) else len(text)].strip()
            for i, m in enumerate(labels)}


output = {}
for manifest in sorted((P / 'content/exams').glob('*/paper.json')):
    paper = json.loads(manifest.read_text())
    if not re.match(r'^hsk-[1-6]-', paper['slug']):
        continue
    code = paper['code']
    doc = pymupdf.open(paths[code])
    for q in paper['questions']:
        entry = {'questionText': q['questionText'], 'options': q['options'], 'section': q['section'], 'correctAnswer': q['correctAnswer'], 'originalExplanation': q['explanation'], 'units': []}
        def add(role, text):
            if text and re.search(r'[\u4e00-\u9fff]', text):
                entry['units'].append({'role': role, 'chinese': text,
                    'pinyin': ' '.join(lazy_pinyin(text, style=Style.TONE, errors=lambda s: [s]))})
        if q['section'] == 'LISTENING':
            if q['id'] in transcripts:
                add('transcript', transcripts[q['id']]['chinese'])
                entry['source'] = transcripts[q['id']]['source']
                if transcripts[q['id']].get('machineTranscript'): entry['machineTranscript'] = True
            else:
                entry['transcriptPending'] = True
        presentation = q['presentation']
        prompt, bank = [], []
        if presentation.get('body'):
            prompt.append(''.join(piece['text'] for piece in presentation['body']))
            if presentation.get('statement'):
                prompt.append('★ ' + ''.join(piece['text'] for piece in presentation['statement']))
        for row in crops[q['id']]:
            pn = int(re.search(r'-page-(\d+)', row['source'])[1])
            if row['source'] in scanned_pages and (code!='H11555D' or pn==4):
                page = scanned_pages[row['source']]
                width,height = page['size']
                x0,y0,x1,y1 = row['crop']
                text='\n'.join(r[1] for r in page['lines'] if x0 <= sum(p[0] for p in r[0])/4/width <= x1 and y0 <= sum(p[1] for p in r[0])/4/height <= y1 and (re.search(r'[\u4e00-\u9fff]',r[1]) or re.fullmatch(r'[A-F0-9（）().．、：:\s]+',r[1])))
            else:
                text = ocr.get(row['output'], chinese_text(doc[pn - (2 if code=='H11555D' and pn>=5 else 1)], row['crop']))
            text = re.sub(r'(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])', '', text)
            text = re.sub(r'^\s*\d+\s*[．.、]\s*', '', text).strip()
            text = re.split(r'第\s*\d+\s*[-—到]\s*\d+\s*题', text)[0]
            if code == 'H20902':
                text = re.sub(r'[,\s]+', '', text)
                if q['section'] == 'LISTENING': text = ''
            (bank if row['purpose'] == 'shared-choice-bank' else prompt).append(text)
        bank_text = '\n'.join(bank)
        prompt_text = '\n'.join(prompt)
        if q['id'] in scanned_reading:
            prompt_text = scanned_reading[q['id']]['passage']
            bank_text = scanned_reading[q['id']].get('bank', '')
        if q['id'] in native_listening:
            prompt_text = '\n'.join(f'{letter} {text}' for letter,text in zip('ABC',native_listening[q['id']]['options']))
            bank_text = ''
        original_options = {chr(65 + i): option.split(' · ')[0] for i, option in enumerate(q['options']) if re.search(r'[\u4e00-\u9fff]', option)}
        choice_text = choices(bank_text) or choices(prompt_text) or original_options
        entry['choices'] = choice_text
        entry['correctChoice'] = choice_text.get(q['correctAnswer'], '')
        if q['section'] == 'READING':
            if not prompt_text:
                raise ValueError(f"{q['id']}: no reading text")
            add('passage', prompt_text)
            add('choices', bank_text)
            is_gap = ('hsk-1-' in paper['slug'] and 36 <= presentation['number'] <= 40) or ('hsk-4-' in paper['slug'] and 46 <= presentation['number'] <= 55) or ('hsk-2-' in paper['slug'] and 41 <= presentation['number'] <= 45) or ('hsk-3-' in paper['slug'] and 51 <= presentation['number'] <= 60)
            if is_gap and entry['correctChoice']:
                completed = re.sub(r'（\s*）|\(\s*\)', entry['correctChoice'], prompt_text, count=1)
                if completed != prompt_text:
                    add('completed', completed)
        elif prompt_text:
            add('statement' if len(q['options']) == 2 else 'choices', prompt_text)
        is_order = paper['slug'].startswith('hsk-4-') and 56 <= presentation['number'] <= 65
        if is_order:
            order = q['options'][ord(q['correctAnswer'])-65]
            if all(letter in choice_text for letter in order):
                entry['correctOrder'] = order
                entry['correctChoice'] = ''
                add('completed', ''.join(choice_text[letter] for letter in order))
        if entry['correctChoice']:
            add('answer', entry['correctChoice'])
        output[q['id']] = entry
(P / 'tmp/bilingual-review-source.json').write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')
print(f'{len(output)} questions, {sum(len(r["units"]) for r in output.values())} source units')
print('Missing transcripts:', [k for k,v in output.items() if v.get('transcriptPending')])
