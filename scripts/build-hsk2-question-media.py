"""Crop HSK 2 source pages into question material; never modify answer data.

Run with Python containing pymupdf and Pillow. Source PDFs are private inputs;
the generated WebP files and presentation index are the deployable outputs.
"""
import argparse
import json
import re
from pathlib import Path
import pymupdf
from PIL import Image
from lib.question_media import anchors, bank_rect, content_bottom, crop

PROJECT = Path(__file__).resolve().parents[1]




def group(number):
    return next((a, b) for a, b in [(1, 10), (11, 15), (16, 20), (21, 30), (31, 35),
                                   (36, 40), (41, 45), (46, 50), (51, 55), (56, 60)] if a <= number <= b)








def build(code_filter=None):
    source_map = json.loads((PROJECT / 'docs/hsk2-audit/source-map.json').read_text())
    sources = {row['code']: Path(source_map['source_root']) / row['paper'] for row in source_map['sets'] if row.get('paper')}
    outputs, audit, examples = {}, [], {}
    for manifest in sorted((PROJECT / 'content/exams').glob('*/paper.json')):
        paper = json.loads(manifest.read_text())
        if not paper['slug'].startswith('hsk-2-'):
            continue
        if code_filter and paper['code'] != code_filter:
            continue
        code, slug = paper['code'], paper['slug']
        doc = pymupdf.open(sources[code])
        directory = PROJECT / 'storage/exams' / code.lower()
        urls = {url for q in paper['questions'] for url in q['presentation'].get('imageUrls', [])}
        if code in ('H20901', 'H21004'):
            # These two papers already have individual images; inspect only the
            # original question pages, never transcripts or the answer key.
            for page_number in range(2, 14):
                pg = doc[page_number - 1]
                if '听力材料' in pg.get_text() or '答案' in pg.get_text()[:120]:
                    break
                section = 'reading' if any(num >= 36 for num, _ in anchors(pg)) else 'listening'
                urls.add(f'/api/exam-media/{slug}/{section}-page-{page_number}.webp')
        pages = {}
        for url in sorted(urls):
            pn = int(re.search(r'-page-(\d+)', url)[1])
            pg = doc[pn - 1]
            pages[pn] = (pg, anchors(pg), url)
        # Worked examples are separate from the learner's answerable question.
        example_by_group = {}
        for first in (1, 11, 21, 31, 36, 41, 46, 51):
            section = 'listening' if first <= 35 else 'reading'
            matches = [(pn, pg, items, url, box) for pn, (pg, items, url) in pages.items()
                       if f'/{section}-page-' in url for num, box in items if num == first]
            if not matches:
                continue
            example_pn, pg, items, url, first_box = matches[0]
            words = pg.get_text('words')
            markers = [w for w in words if '例如' in w[4] and w[1] < first_box[1]]
            if not markers:
                continue
            marker = markers[-1]
            top = marker[1] - 17
            bottom = first_box[1] - 17
            if first == 1:
                ranges = [w[3] for w in words if re.search(r'第\s*1[-－–]10', w[4]) and w[1] < marker[1]]
                top = max(ranges, default=pg.rect.height * .19) + 8
                center = (first_box[1] + first_box[3]) / 2
                pictures = [im['bbox'] for im in pg.get_image_info() if im['bbox'][0] > first_box[2]
                            and abs((im['bbox'][1] + im['bbox'][3]) / 2 - center) < 38]
                if pictures:
                    bottom = min(r[1] for r in pictures) - 6
            filename = f'{section}-example-{first}.webp'
            # Render from the original PDF so example availability does not depend
            # on whether the old importer stored full-page images.
            pix = pg.get_pixmap(matrix=pymupdf.Matrix(2, 2), clip=pymupdf.Rect(pg.rect.width * .14, top, pg.rect.width * .88, bottom), alpha=False)
            im = Image.frombytes('RGB', [pix.width, pix.height], pix.samples)
            im.save(directory / filename, 'WEBP', quality=90)
            example_by_group[first] = [f'/api/exam-media/{slug}/{filename}']
        for q in paper['questions']:
            first, _ = group(q['presentation']['number'])
            example_group = {16: 11, 56: 51}.get(first, first)
            if example_group in example_by_group:
                examples[q['id']] = example_by_group[example_group]
        if code in ('H20901', 'H21004'):
            print(f'{code}: existing question media retained; examples prepared', flush=True)
            continue
        for q in paper['questions']:
            n = q['presentation']['number']
            section = q['section'].lower()
            a, b = group(n)
            candidates = [(pn, pg, items, url, box) for pn, (pg, items, url) in pages.items()
                          if f'/{section}-page-' in url for num, box in items if num == n]
            if len(candidates) != 1:
                raise ValueError(f'{code} Q{n}: expected one source anchor, got {len(candidates)}')
            pn, page, items, original_url, box = candidates[0]
            regions = []
            # Matching tasks need the shared lettered choices, without the worked example.
            if a in (11, 16, 36, 41, 51, 56):
                for bank_pn, (bank_page, bank_items, bank_url) in sorted(pages.items()):
                    if f'/{section}-page-' not in bank_url:
                        continue
                    if not any(a <= num <= b for num, _ in bank_items):
                        continue
                    rect = bank_rect(bank_page, [(num, r) for num, r in bank_items if a <= num <= b])
                    if rect:
                        regions.append((bank_pn, bank_page, bank_url, rect, 'shared-choice-bank'))
            if n <= 10:
                # The number is vertically centered alongside the picture. Some PDFs
                # split one picture into two raster strips, so collect both halves.
                center = (box[1] + box[3]) / 2
                images = [im['bbox'] for im in page.get_image_info() if im['bbox'][0] > box[2]
                          and abs((im['bbox'][1] + im['bbox'][3]) / 2 - center) < 38]
                if not images:
                    raise ValueError(f'{code} Q{n}: no original picture at numbered row')
                rect = [min(r[0] for r in images) - 3, min(r[1] for r in images) - 3,
                        max(r[2] for r in images) + 3, max(r[3] for r in images) + 3]
                regions.append((pn, page, original_url, rect, 'question-picture'))
            elif a not in (11, 16):
                # A normal numbered prompt includes all its printed choices and pinyin.
                # The next numbered prompt establishes the lower boundary.
                next_boxes = [r for num, r in items if num > n and r[1] > box[1] + 4]
                bottom = min((r[1] - 17 for r in next_boxes), default=content_bottom(page))
                # A part can end halfway down a page. Exclude the following
                # part's heading and worked example as well as its questions.
                headings = [w[1] - 10 for w in page.get_text('words')
                            if w[1] > box[3] + 5 and ('部分' in w[4] or re.search(r'第\s*\d+[-－–]\d+', w[4]))]
                if headings:
                    bottom = min(bottom, min(headings))
                rect = [page.rect.width * .14, box[1] - 17, page.rect.width * .88, bottom]
                regions.append((pn, page, original_url, rect, 'question-prompt'))
                # Preserve continuation text above the next numbered question when
                # the source manifest assigns the current prompt to another page.
                for following in q['presentation']['imageUrls']:
                    next_pn = int(re.search(r'-page-(\d+)', following)[1])
                    if next_pn != pn + 1 or next_boxes:
                        continue
                    next_page, next_items, _ = pages[next_pn]
                    next_anchor = min((r[1] for num, r in next_items if num > n), default=None)
                    text_top = [w[1] for w in next_page.get_text('words') if .07 * next_page.rect.height < w[1] < (next_anchor or 0) - 25]
                    if text_top and not any('部分' in w[4] or '例如' in w[4] for w in next_page.get_text('words') if w[1] < (next_anchor or 0)):
                        regions.append((next_pn, next_page, following,
                                        [next_page.rect.width * .14, min(text_top) - 5, next_page.rect.width * .88, next_anchor - 17], 'prompt-continuation'))
            if not regions:
                raise ValueError(f'{code} Q{n}: missing question material')
            media = []
            for i, (source_pn, source_page, url, rect, purpose) in enumerate(regions, 1):
                filename = f'{section}-question-{n}-{i}.webp'
                normalized = crop(directory / url.split('/')[-1], rect, source_page, directory / filename)
                media.append(f'/api/exam-media/{slug}/{filename}')
                audit.append({'questionId': q['id'], 'source': url, 'crop': normalized, 'purpose': purpose, 'output': media[-1]})
            outputs[q['id']] = {'sourceImages': q['presentation']['imageUrls'], 'images': media}
        print(f'{code}: 60 questions prepared', flush=True)
    if code_filter:
        dest = PROJECT / 'tmp/hsk2-question-media-preview.json'
    else:
        dest = PROJECT / 'content/hsk2-question-media.json'
    dest.write_text(json.dumps(outputs, ensure_ascii=False, indent=2) + '\n')
    (PROJECT / ('tmp/hsk2-examples-preview.json' if code_filter else 'content/hsk2-question-examples.json')).write_text(json.dumps(examples, ensure_ascii=False, indent=2) + '\n')
    (PROJECT / ('tmp/hsk2-question-crops-preview.json' if code_filter else 'docs/hsk2-audit/question-crops.json')).write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(outputs)} questions; {len(audit)} original-source crops')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--code')
    args = parser.parse_args()
    build(args.code)
