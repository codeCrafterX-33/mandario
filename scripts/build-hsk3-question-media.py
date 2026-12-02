"""Prepare focused HSK 3 question and example crops from audited source PDFs."""
import json
import re
from pathlib import Path
import pymupdf
from lib.question_media import anchors, bank_rect, content_bottom, crop

PROJECT = Path(__file__).resolve().parents[1]
ROOT = Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题/HSK3级真题 32套')
GROUPS = [(1, 5), (6, 10), (11, 20), (21, 30), (31, 40), (41, 45), (46, 50), (51, 55), (56, 60), (61, 70)]
media, examples, audit = {}, {}, []
for source in json.loads((PROJECT / 'docs/hsk134-audit/hsk34-source-map.json').read_text()):
    if source['level'] != 3:
        continue
    code = source['code']
    paper = json.loads((PROJECT / f'content/exams/{code.lower()}/paper.json').read_text())
    slug = paper['slug']
    directory = PROJECT / f'storage/exams/{code.lower()}'
    doc = pymupdf.open(ROOT / source['folder'] / source['questionPdf'])
    urls = sorted({u for q in paper['questions'] for u in q['presentation']['imageUrls']})
    pages = {int(re.search(r'-page-(\d+)', u)[1]): (doc[int(re.search(r'-page-(\d+)', u)[1]) - 1], u) for u in urls}
    page_anchors = {pn: anchors(pg) for pn, (pg, _) in pages.items()}
    for a, b in GROUPS:
        section = 'listening' if a <= 40 else 'reading'
        bank_regions = []
        example_urls = []
        for pn, (page, url) in sorted(pages.items()):
            if f'/{section}-page-' not in url:
                continue
            items = [(n, box) for n, box in page_anchors[pn] if a <= n <= b]
            if not items:
                continue
            if a in (1, 6, 41, 46, 51, 56):
                rect = bank_rect(page, items)
                if rect:
                    bank_regions.append((pn, page, url, rect, 'shared-choice-bank'))
            first_y = min(box[1] for _, box in items)
            words = page.get_text('words')
            markers = [w for w in words if '例如' in w[4] and w[1] < first_y]
            if markers:
                marker = markers[-1]
                rect = [page.rect.width * .14, marker[1] - 17, page.rect.width * .88, first_y - 17]
                filename = f'{section}-example-{a}.webp'
                crop(directory / url.split('/')[-1], rect, page, directory / filename)
                example_urls.append(f'/api/exam-media/{slug}/{filename}')
        # A second matching bank uses the same worked example as the first
        # bank in its part; these continuation pages do not repeat the example.
        if not example_urls and a in (6, 46):
            example_urls = examples.get(paper['questions'][0 if a == 6 else 40]['id'], [])
        if a in (1, 6, 41, 46, 51, 56) and not bank_regions:
            raise ValueError(f'{code} group {a}: missing shared bank')
        for n in range(a, b + 1):
            q = paper['questions'][n - 1]
            candidates = [(pn, pg, url, box) for pn, (pg, url) in pages.items()
                          if f'/{section}-page-' in url for number, box in page_anchors[pn] if number == n]
            if len(candidates) != 1:
                raise ValueError(f'{code} Q{n}: ambiguous or missing source anchor')
            pn, page, url, box = candidates[0]
            regions = list(bank_regions)
            if a not in (1, 6):
                lower = [r[1] - 17 for number, r in page_anchors[pn] if number > n and r[1] > box[1] + 4]
                lower += [w[1] - 10 for w in page.get_text('words') if w[1] > box[3] + 5 and
                          ('部分' in w[4] or re.search(r'第\s*\d+[-－–]\d+', w[4]))]
                bottom = min(lower, default=content_bottom(page))
                rect = [page.rect.width * .14, box[1] - 17, page.rect.width * .88, bottom]
                regions.append((pn, page, url, rect, 'question-prompt'))
            output = []
            for i, (source_pn, pg, original, rect, purpose) in enumerate(regions, 1):
                filename = f'{section}-question-{n}-{i}.webp'
                normalized = crop(directory / original.split('/')[-1], rect, pg, directory / filename)
                output.append(f'/api/exam-media/{slug}/{filename}')
                audit.append({'questionId': q['id'], 'source': original, 'crop': normalized, 'purpose': purpose, 'output': output[-1]})
            media[q['id']] = {'sourceImages': q['presentation']['imageUrls'], 'images': output, 'choiceCount': 5 if a in (6, 46) else len(q['options'])}
            if example_urls:
                examples[q['id']] = example_urls
    print(f'{code}: 70 questions prepared', flush=True)
(PROJECT / 'content/hsk3-question-media.json').write_text(json.dumps(media, ensure_ascii=False, indent=2) + '\n')
(PROJECT / 'content/hsk3-question-examples.json').write_text(json.dumps(examples, ensure_ascii=False, indent=2) + '\n')
(PROJECT / 'docs/hsk134-audit/hsk3-question-crops.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n')
print(f'{len(media)} questions; {len(audit)} source crops')
