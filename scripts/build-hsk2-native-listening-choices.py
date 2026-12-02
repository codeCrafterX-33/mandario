"""Build client-safe text choices matching H20901; never include review answers/scripts."""
import json,re
from pathlib import Path
import pymupdf
from pypinyin import lazy_pinyin,Style
P=Path(__file__).resolve().parents[1]
s=json.loads((P/'docs/hsk2-audit/source-map.json').read_text())
paths={r['code']:Path(s['source_root'])/r['paper'] for r in s['sets'] if r.get('paper')}
crops=json.loads((P/'docs/hsk2-audit/question-crops.json').read_text())
manual=json.loads((P/'content/review-sources/h20902-listening-options.json').read_text())
def original_table_cells(doc,pn):
    page=doc[pn-1];originals={ref:doc.xref_stream(ref) for ref in page.get_contents()}
    number=rb'(-?[0-9]+(?:\.[0-9]+)?)'
    rectangle=re.compile(number+rb'\s+'+number+rb'\s+'+number+rb'\s+'+number+rb'\s+re\s+W\*?\s+n\s*$')
    blocks=re.compile(rb'\bBT\b.*?\bET\b',re.S)
    locations={};rectangles=set()
    for ref,stream in originals.items():
        for match in blocks.finditer(stream):
            clip=rectangle.search(stream[max(0,match.start()-250):match.start()])
            if clip:
                rect=tuple(float(v) for v in clip.groups());locations[ref,match.start()]=rect;rectangles.add(rect)
    result=[]
    for rect in rectangles:
        for ref,stream in originals.items():
            # Preserve font/text state in suppressed blocks. Later numeric text
            # can inherit it across BT/ET and graphics-state save/restore calls.
            filtered=blocks.sub(lambda m:m[0] if locations.get((ref,m.start()))==rect else re.sub(rb'\[.*?\]\s*TJ',b'[] TJ',m[0],flags=re.S),stream)
            doc.update_stream(ref,re.sub(rb'\bW\*?\s+n\b',b'',filtered))
        page=doc.reload_page(page)
        lines=[]
        for line in page.get_text(sort=False).splitlines():
            line=line.strip()
            if re.search(r'[\u4e00-\u9fff]',line) or re.fullmatch(r'[0-9ABC\s．.、：:（）()%-]+',line):lines.append(line)
        text=re.sub(r'\s+','',''.join(lines))
        if re.match(r'^[ABC](?:[\u4e00-\u9fff0-9])',text):
            result.append((text[0],text[1:],page.rect.height-rect[1]-rect[3]/2))
    for ref,stream in originals.items():doc.update_stream(ref,stream)
    if rectangles:doc.reload_page(page)
    return result

output={}
for manifest in sorted((P/'content/exams').glob('*/paper.json')):
    paper=json.loads(manifest.read_text())
    if not paper['slug'].startswith('hsk-2-') or paper['code'] in ('H20901','H21004'):continue
    doc=pymupdf.open(paths[paper['code']]);cell_cache={}
    for q in paper['questions'][20:35]:
        n=q['presentation']['number']
        if paper['code']=='H20902':options=manual[str(n)]
        else:
            # Word's table clipping can hide wrapped Chinese. Recover the text
            # from a temporary in-memory page, then read each physical A/B/C cell
            # separately so wrapped choices cannot interleave with another cell.
            source=next(r for r in crops if r['questionId']==q['id'] and r['purpose']=='question-prompt')
            pn=int(re.search(r'-page-(\d+)',source['source'])[1])
            if pn not in cell_cache:cell_cache[pn]=original_table_cells(doc,pn)
            page=doc[pn-1]
            for xref in page.get_contents():
                doc.update_stream(xref,re.sub(rb'\bW\*?\s+n\b',b'',doc.xref_stream(xref)))
            page=doc.reload_page(page);words=page.get_text('words')
            numbers=[w for w in words if re.match(rf'^{n}[．.、]',w[4]) and w[0]<page.rect.width*.32]
            if len(numbers)!=1:raise ValueError(f'{q["id"]}: ambiguous number')
            cy=(numbers[0][1]+numbers[0][3])/2
            labels={}
            for letter in 'ABC':
                candidates=[w for w in words if re.match(rf'^{letter}(?:$|[\u4e00-\u9fff0-9])',w[4])]
                if not candidates:raise ValueError(f'{q["id"]}: missing label {letter}')
                labels[letter]=min(candidates,key=lambda w:abs((w[1]+w[3])/2-cy))
            options=[]
            for i,letter in enumerate('ABC'):
                cells=[c for c in cell_cache[pn] if c[0]==letter]
                if cells:
                    options.append(min(cells,key=lambda c:abs(c[2]-cy))[1])
                    continue
                label=labels[letter];center=(label[1]+label[3])/2
                same_column=[w for w in words if re.match(rf'^{letter}(?:$|[\u4e00-\u9fff0-9])',w[4]) and abs(w[0]-label[0])<10]
                centers=[(w[1]+w[3])/2 for w in same_column]
                above=[y for y in centers if y<center-3];below=[y for y in centers if y>center+3]
                top=(max(above)+center)/2 if above else source['crop'][1]*page.rect.height
                bottom=(min(below)+center)/2 if below else source['crop'][3]*page.rect.height
                left=label[0]-3
                right=labels['ABC'[i+1]][0]-4 if i<2 else page.rect.width*.9
                raw=page.get_text(clip=pymupdf.Rect(left,top,right,bottom),sort=False)
                lines=[]
                for line in raw.splitlines():
                    line=line.strip()
                    if re.search(r'[\u4e00-\u9fff]',line) or re.fullmatch(r'[0-9ABC\s．.、：:（）()%-]+',line):lines.append(line)
                text=re.sub(r'^'+letter+r'\s*','',''.join(lines))
                options.append(re.sub(r'\s+','',text))
        if len(options)!=3 or any(not o.strip() for o in options):raise ValueError(q['id'])
        page=None
        output[q['id']]={'sourceOptions':q['options'],'sourceImages':q['presentation']['imageUrls'],'sourceQuestion':q['questionText'],
            'options':options,'pinyin':[' '.join(lazy_pinyin(o,style=Style.TONE,errors=lambda s:[s])) if re.search(r'[\u4e00-\u9fff]',o) else '' for o in options]}
(P/'content/hsk2-native-listening-choices.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
print(f'{len(output)} native listening choice rows')
