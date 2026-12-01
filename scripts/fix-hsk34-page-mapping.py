"""Remove cover/introduction matches from HSK 3/4 question page mappings."""
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parents[1]
text_rows = {r['code']: r for r in map(json.loads, open('/tmp/mandario-hsk34-questions.jsonl'))}
source_map_path = root / 'docs/hsk134-audit/hsk34-source-map.json'
source_rows = json.loads(source_map_path.read_text())
changed = 0
for source in source_rows:
    code = source['code']
    level = source['level']
    limit = 70 if level == 3 else 85
    pages = text_rows[code]['pages']
    first_range = 5 if level == 3 else 10
    first = next((i for i, page in enumerate(pages)
                  if re.search(r'一\s*、\s*听\s*力', page['text'])
                  and re.search(rf'第\s*1\s*[-－–]\s*{first_range}\s*题', page['text'])
                  and re.search(r'(?<!\d)1[．.、]', page['text'])), None)
    if first is None:
        raise ValueError(f'{code}: first listening page not found')
    last = next((i for i, page in enumerate(pages[first + 1:], first + 1)
                 if re.search(r'三\s*、\s*书\s*写', page['text'])), len(pages))
    positions = {}
    for page in pages[first:last]:
        for value in re.findall(r'(?<!\d)(\d{1,3})[．.、]', page['text']):
            number = int(value)
            if 1 <= number <= limit:
                positions.setdefault(number, page['number'])
    manifest_path = root / 'content/exams' / code.lower() / 'paper.json'
    manifest = json.loads(manifest_path.read_text())
    for question in manifest['questions']:
        number = question['presentation']['number']
        if number not in positions:
            if level == 4 and number in (80, 82, 84):
                positions[number] = positions[number - 1]
            else:
                raise ValueError(f'{code} Q{number}: no question page')
        prefix = 'listening' if number <= (40 if level == 3 else 45) else 'reading'
        url = f'/api/exam-media/hsk-{level}-{code.lower()}/{prefix}-page-{positions[number]}.webp'
        if question['presentation']['imageUrls'] != [url]:
            question['presentation']['imageUrls'] = [url]
            changed += 1
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    source['pages'] = sorted(set(positions.values()))
source_map_path.write_text(json.dumps(source_rows, ensure_ascii=False, indent=2) + '\n')
print(f'Corrected {changed} question page mappings')
