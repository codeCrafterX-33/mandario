"""Client-safe H20901-style reading text and individually selectable picture choices."""
import json,re
from pathlib import Path
import pymupdf
from pypinyin import lazy_pinyin,Style
from lib.question_media import crop
P=Path(__file__).resolve().parents[1]
reviews=json.loads((P/'content/hsk-answer-review.json').read_text())
source=json.loads((P/'docs/hsk2-audit/source-map.json').read_text())
paths={r['code']:Path(source['source_root'])/r['paper'] for r in source['sets'] if r.get('paper')}
audits=json.loads((P/'docs/hsk2-audit/question-crops.json').read_text())
previous=json.loads((P/'content/hsk2-native-presentation.json').read_text()) if (P/'content/hsk2-native-presentation.json').exists() else {}
focused=json.loads((P/'content/hsk2-question-media.json').read_text())

def clean(text):
    return re.sub(r'\s+','',text).strip()
def ruby(text):
    # One source character per ruby segment preserves line wrapping and exact Chinese.
    text=clean(text)
    tones=lazy_pinyin(text,style=Style.TONE,errors=lambda value:list(value))
    if len(tones)!=len(text):raise ValueError('Pinyin alignment failed')
    return [dict(text=c,**({'pinyin':p} if re.match(r'[\u4e00-\u9fff]',c) else {})) for c,p in zip(text,tones)]
output={};asset_urls=set();bank_assets={}
for manifest in sorted((P/'content/exams').glob('*/paper.json')):
    paper=json.loads(manifest.read_text())
    if not paper['slug'].startswith('hsk-2-'):continue
    code,slug=paper['code'],paper['slug']
    doc=pymupdf.open(paths[code])
    # The reference papers already have separate option pictures and real text.
    if code in ('H20901','H21004'):continue
    for first,last in [(11,15),(16,20),(36,40)]:
        row=next(a for a in audits if a['questionId']==f'{code.lower()}-q{first:02}' and a['purpose']=='shared-choice-bank')
        pn=int(re.search(r'-page-(\d+)',row['source'])[1]);page=doc[pn-1]
        bounds=[v*(page.rect.width if i%2==0 else page.rect.height) for i,v in enumerate(row['crop'])]
        letters={}
        for w in page.get_text('words'):
            if re.fullmatch(r'[A-F][．.、]?',w[4]) and bounds[0]-2<=w[0]<=bounds[2] and bounds[1]<=w[1]<=bounds[3]:letters[w[4][0]]=w
        count=len(paper['questions'][first-1]['options'])
        if sorted(letters)!=list('ABCDEF'[:count]):raise ValueError(f'{code} bank {first}: {sorted(letters)} != {count}')
        urls=[]
        for letter in 'ABCDEF'[:count]:
            w=letters[letter];cy=(w[1]+w[3])/2
            column=[(v[1]+v[3])/2 for v in letters.values() if abs(v[0]-w[0])<20]
            above=[y for y in column if y<cy-10];below=[y for y in column if y>cy+10]
            top=(max(above)+cy)/2 if above else bounds[1]
            bottom=(min(below)+cy)/2 if below else bounds[3]
            right=min([v[0]-6 for v in letters.values() if v[0]>w[0]+30],default=bounds[2])
            rect=[w[2]+3,top,right,bottom]
            filename=f'{"listening" if first<36 else "reading"}-choice-{first}-{letter.lower()}.webp'
            crop(P/'storage/exams'/code.lower()/row['source'].split('/')[-1],rect,page,P/'storage/exams'/code.lower()/filename)
            url=f'/api/exam-media/{slug}/{filename}';urls.append(url);asset_urls.add(url)
        for n in range(first,last+1):bank_assets[f'{code.lower()}-q{n:02}']=urls
    for q in paper['questions']:
        n=q['presentation']['number'];review=reviews[q['id']]
        entry={'sourceSignature':previous.get(q['id'],{}).get('sourceSignature',review['signature'])}
        if q['id'] in bank_assets:
            entry['optionImages']=bank_assets[q['id']]
            entry['removeImages']=[a['output'] for a in audits if a['questionId']==q['id'] and a['purpose']=='shared-choice-bank']
        if n>=36:
            passage=next(u['chinese'] for u in review['units'] if u['role']=='passage')
            if '★' in passage:
                body,statement=passage.split('★',1)
                statement=re.sub(r'[（(]\s*[）)]\s*$','',statement)
                entry['body']=ruby(body);entry['statement']=ruby(statement)
            else:entry['body']=ruby(passage)
            if n>=41:
                # Use only original source choices; never completed sentences or answers.
                choices=review['choices']
                if len(q['options'])>2:
                    if list(sorted(choices))!=list('ABCDEF'[:len(q['options'])]):raise ValueError(f'{q["id"]}: incomplete choices')
                    entry['options']=[clean(choices[l]) for l in 'ABCDEF'[:len(q['options'])]]
                    entry['optionRuby']=[ruby(x) for x in entry['options']]
                entry['removeImages']=focused[q['id']]['images']
            else:
                # Prompt sentence becomes text; retain only the individually cropped pictures.
                entry['removeImages']=focused[q['id']]['images']
        if len(entry)>1:output[q['id']]=entry
(P/'content/hsk2-native-presentation.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
(P/'tmp/hsk2-native-picture-assets.json').write_text(json.dumps(sorted(asset_urls),indent=2)+'\n')
print(f'{len(output)} native questions; {len(asset_urls)} separate picture choices')
