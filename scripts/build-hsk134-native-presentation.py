"""Build unanswered, structure-aware HSK 1/3/4 presentations from audited sources.

Only printed passage/statement/choices are used. Review solutions and audio
transcripts are deliberately excluded; answer keys and source manifests stay intact.
"""
import json,re,sys
from pathlib import Path
import pymupdf
from pypinyin import lazy_pinyin,Style
from lib.question_media import crop,anchors
from lib.pdf_table_text import original_table_cells
from lib.scanned_question_text import ScannedPage,scanned_anchors
P=Path(__file__).resolve().parents[1]
R=Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')
reviews=json.loads((P/'content/hsk-answer-review.json').read_text())
outpath=P/'content/hsk134-native-presentation.json'
previous=json.loads(outpath.read_text()) if outpath.exists() else {}
rows=json.loads((P/'docs/hsk134-audit/hsk1-source-map.json').read_text())+json.loads((P/'docs/hsk134-audit/hsk34-source-map.json').read_text())
sources={r['code']:r for r in rows}
corrections=json.loads((P/'content/review-sources/hsk1-native-choice-corrections.json').read_text())
audits={l:json.loads((P/f'docs/hsk134-audit/hsk{l}-question-crops.json').read_text()) for l in [1,3,4]}
focused={l:json.loads((P/f'content/hsk{l}-question-media.json').read_text()) for l in [1,3,4]}
assets=set()
levels=[int(x) for x in sys.argv[1:]] or [1,3,4]
output={k:v for k,v in previous.items() if (int(k[1]) if k.startswith('h') else 1) not in levels}
assetpath=P/'tmp/hsk134-native-picture-assets.json'
if assetpath.exists():assets.update(u for u in json.loads(assetpath.read_text()) if int(u.split('/')[3][4]) not in levels)
def clean(t):
    # Source PDFs carry a split, lower-case website watermark in some text runs.
    t=t.replace('cB：','B：').replace('前c好','前好')
    t=re.sub(r'\s+(?:[a-z]\s*){1,20}$','',t)
    t=re.sub(r'[a-z]+(?:\.[a-z]*)?$','',t)
    return re.sub(r'\s+','',t).strip()
def ruby(t,level):
    if level!=1:
        t='\n'.join(clean(line) for line in t.splitlines() if line.strip())
        if not t:raise ValueError('Empty printed content')
        return [{'text':t}]
    t=clean(t)
    if not t:raise ValueError('Empty printed content')
    tones=lazy_pinyin(t,style=Style.TONE,errors=lambda v:list(v))
    if len(tones)!=len(t):raise ValueError('Pinyin alignment')
    return [dict(text=c,**({'pinyin':p} if re.match(r'[\u4e00-\u9fff]',c) else {})) for c,p in zip(t,tones)]
def unit(v,role):return next((u['chinese'] for u in v['units'] if u['role']==role),None)
def bounds(row,page):return [v*(page.rect.width if i%2==0 else page.rect.height) for i,v in enumerate(row['crop'])]
def letters(page,rect,count):
    found={}
    for w in page.get_text('words'):
        m=re.match(r'^([A-F])(?:[．.、]|$|[\u4e00-\u9fff])',w[4])
        if m and rect[0]-3<=w[0]<=rect[2]+3 and rect[1]-3<=w[1]<=rect[3]+3:found[m[1]]=w
    if getattr(page,'is_scanned',False) and count==3 and len(found)==1:
        reference=next(iter(found.values()));
        for letter in 'ABC':
            candidates=[w for w in page.get_text('words') if w[4]==letter]
            if candidates:
                w=candidates[0];found[letter]=(w[0],reference[1],w[2],reference[3],letter,0,0,0)
    if getattr(page,'is_scanned',False) and count==3 and len(found)==2:
        a,b=sorted(found);wa,wb=found[a],found[b];step=(wb[0]-wa[0])/(ord(b)-ord(a))
        missing=next(l for l in 'ABC' if l not in found);dx=step*(ord(missing)-ord(a));found[missing]=(wa[0]+dx,wa[1],wa[2]+dx,wa[3],missing,0,0,0)
    if set(found)!=set('ABCDEF'[:count]):raise ValueError(f'Expected {count} picture labels, found {found}')
    return found
for manifest in sorted((P/'content/exams').glob('*/paper.json')):
    paper=json.loads(manifest.read_text());level=int(paper['slug'][4])
    if level not in levels:continue
    code,slug=paper['code'],paper['slug'];s=sources[code]
    doc=pymupdf.open(R/f'HSK{level}级真题 {34 if level==1 else 32}套'/s.get('sourceFolder',s.get('folder'))/s['questionPdf'])
    directory=P/'storage/exams'/code.lower();bankcache={};pagecache={};cellcache={}
    def page_for(row):
        pn=int(re.search(r'-page-(\d+)',row['source'])[1])
        if pn not in pagecache:
            page=doc[pn-(2 if code=='H11555D' and pn>=5 else 1)]
            if code in ['H11224','H11225','H11226'] or (code=='H11555D' and pn==4):page=ScannedPage(page,row['source'])
            pagecache[pn]=page
        return pagecache[pn]
    def save(row,page,rect,filename):
        crop(directory/row['source'].split('/')[-1],rect,page,directory/filename)
        url=f'/api/exam-media/{slug}/{filename}';assets.add(url);return url
    for q in paper['questions']:
        qid=q['id'];n=q['presentation']['number'];v=reviews[qid]
        entry={'sourceSignature':previous.get(qid,{}).get('sourceSignature',v['signature']),'removeImages':focused[level][qid]['images']}
        qr=[a for a in audits[level] if a['questionId']==qid]
        count=focused[level][qid].get('choiceCount',len(q['options']))
        picturebank=(level==1 and (11<=n<=15 or 26<=n<=30)) or (level==3 and n<=10)
        if picturebank:
            row=next(a for a in qr if a['purpose']=='shared-choice-bank');page=page_for(row);rect=bounds(row,page)
            key=row['source'],tuple(row['crop'])
            if key not in bankcache:
                if getattr(page,'is_scanned',False):
                    # Manually checked against all six original scan pages. OCR
                    # misses most A-F labels, so use the visible physical cells.
                    section=q['section'].lower()
                    cols=([.24,.47],[.58,.83]) if section=='listening' else ([.20,.44],[.55,.83])
                    ys={'H11224':{'listening':[(.18,.31),(.32,.46),(.47,.60)],'reading':[(.18,.32),(.35,.445),(.455,.60)]},'H11225':{'listening':[(.19,.32),(.33,.47),(.48,.62)],'reading':[(.18,.32),(.32,.44),(.445,.59)]},'H11226':{'listening':[(.20,.33),(.33,.48),(.48,.63)],'reading':[(.18,.32),(.33,.45),(.45,.61)]}}[code][section]
                    urls=[]
                    for i,l in enumerate('ABCDEF'):
                        x0,x1=cols[i%2];y0,y1=ys[i//2]
                        urls.append(save(row,page,[x0*page.rect.width,y0*page.rect.height,x1*page.rect.width,y1*page.rect.height],f'{section}-choice-{n}-{l.lower()}.webp'))
                    bankcache[key]=urls
                else:bankcache[key]=[]
                ls={} if bankcache[key] else letters(page,rect,count);urls=bankcache[key]
                for letter in sorted(ls):
                    w=ls[letter];cy=(w[1]+w[3])/2
                    column=[(x[1]+x[3])/2 for x in ls.values() if abs(x[0]-w[0])<page.rect.width*.12]
                    above=[y for y in column if y<cy-10];below=[y for y in column if y>cy+10]
                    top=(max(above)+cy)/2 if above else rect[1]
                    bottom=(min(below)+cy)/2 if below else rect[3]
                    right=min([x[0]-6 for x in ls.values() if x[0]>w[0]+page.rect.width*.12],default=rect[2])
                    urls.append(save(row,page,[w[2]+3,top,right,bottom],f'{q["section"].lower()}-choice-{n}-{letter.lower()}.webp'))
                bankcache[key]=urls
            entry['optionImages']=bankcache[key]
        if level==1 and (n<=10 or 21<=n<=25):
            row=next(a for a in qr if a['purpose']=='question-prompt');page=page_for(row);rect=bounds(row,page)
            first=1 if n<=5 else 6 if n<=10 else 21
            items=anchors(page)
            if getattr(page,'is_scanned',False):
                pn=int(re.search(r'-page-(\d+)',row['source'])[1]);expected=[first+i for i in range(5)]
                if first==6:expected=[6,7,8] if pn==s['pageGroups']['6'][0] else [9,10]
                items=scanned_anchors(page,expected)
            box=next((b for num,b in items if num==n),None)
            if not box:raise ValueError(f'{qid} number missing')
            cy=(box[1]+box[3])/2
            ims=[im['bbox'] for im in page.get_image_info() if im['bbox'][0]>box[0] and abs((im['bbox'][1]+im['bbox'][3])/2-cy)<48]
            if n<=5 or n>=21:
                if ims:
                    pic=[min(x[0] for x in ims)-2,min(x[1] for x in ims)-2,max(x[2] for x in ims)+2,max(x[3] for x in ims)+2]
                else:
                    # Scanned rows are evenly spaced; the crop contains only the current row.
                    pic=[page.rect.width*.30,cy-page.rect.height*.043,page.rect.width*(.50 if n>=21 else .55),cy+page.rect.height*.043]
                entry['images']=[save(row,page,pic,f'{q["section"].lower()}-choice-{n}-a.webp')]
                if n>=21:
                    text=unit(v,'passage') or ''
                    text=re.split(rf'{n}[．.、]',text)[-1]
                    text=re.sub(r'[√×]','',text)
                    entry['body']=ruby(text,level)
            else:
                # A/B/C labels sit below the pictures, unlike the shared banks.
                ls=letters(page,[rect[0],rect[1],rect[2],rect[3]],3)
                urls=[]
                for i,l in enumerate('ABC'):
                    w=ls[l]
                    left=(ls['ABC'[i-1]][0]+w[0])/2 if i else box[2]+5
                    right=(w[0]+ls['ABC'[i+1]][0])/2 if i<2 else rect[2]
                    pieces=[im for im in ims if left<(im[0]+im[2])/2<right]
                    cell=[min(x[0] for x in pieces)-2,min(x[1] for x in pieces)-2,max(x[2] for x in pieces)+2,max(x[3] for x in pieces)+2] if pieces else [left,rect[1]+4,right,w[1]-3]
                    urls.append(save(row,page,cell,f'listening-choice-{n}-{l.lower()}.webp'))
                entry['optionImages']=urls
        if (level==1 and (n>=26 or 16<=n<=20)) or (level==3 and n>=11) or level==4:
            statement=unit(v,'statement') if q['section']=='LISTENING' else None
            passage=unit(v,'passage') if q['section']=='READING' else None
            if level==1 and 31<=n<=35 and code in corrections:passage=corrections[code]['prompts'][n-31]
            if statement:
                statement=re.sub(r'[（(]\s*[）)]\s*$','',statement.lstrip('★ '))
                entry['body']=ruby(statement,level)
            if passage:
                # The printed choice tail repeats the buttons. Ordering A/B/C is
                # deliberately retained as the unsolved task, with six permutations.
                ordering=level==4 and 56<=n<=65
                passage=re.sub(r'^\s*\d+[-－–]\d+[．.、]\s*','',passage)
                if not ordering and ((level==3 and n>=61) or (level==4 and n>=66)):
                    passage=re.split(r'\n\s*A[．.、]?\s*',passage,maxsplit=1)[0]
                if '★' in passage:
                    body,prompt=passage.split('★',1);entry['body']=ruby(body,level);entry['statement']=ruby(prompt,level)
                else:entry['body']=ruby(passage,level)
            needchoices=(level==1 and (16<=n<=20 or n>=31)) or (level==3 and n>=21) or (level==4 and (11<=n<=55 or n>=66))
            if needchoices:
                choices=v['choices']
                if level==1 and 31<=n<=35 and code in corrections:choices=dict(zip('ABCDEF',corrections[code]['choices']))
                if level==1 and 16<=n<=20 and code not in ['H11224','H11225','H11226']:
                    row=next(a for a in qr if a['purpose']=='question-prompt');page=page_for(row)
                    pn=int(re.search(r'-page-(\d+)',row['source'])[1])
                    if pn not in cellcache:
                        textdoc=pymupdf.open(stream=doc.tobytes(),filetype="pdf");cellcache[pn]=original_table_cells(textdoc,pn-(1 if code=='H11555D' and pn>=5 else 0));textdoc.close()
                    cells=cellcache[pn]
                    box=next(b for num,b in anchors(page) if num==n);cy=(box[1]+box[3])/2
                    candidate={}
                    for l,t,y in cells:
                        if abs(y-cy)<30:candidate[l]=t
                    if set(candidate)==set('ABC'):choices=candidate
                    else:choices={}
                if set(choices)!=set('ABCDEF'[:count]):
                    row=next(a for a in qr if a['purpose']==('shared-choice-bank' if level==1 and n>=31 else 'question-prompt'))
                    page=page_for(row);rect=bounds(row,page)
                    if level==1 and n>=31:rect=[page.rect.width*.55,rect[1],page.rect.width*.96,page.rect.height*.91]
                    ws=[w for w in page.get_text('words') if rect[0]-2<=w[0]<=rect[2] and rect[1]<=w[1]<=rect[3]]
                    labels={}
                    for w in ws:
                        m=re.match(r'^([A-F])(?:[．.、]|$|[0-9\u4e00-\u9fff])',w[4])
                        if m:labels[m[1]]=w
                    if set(labels)!=set('ABCDEF'[:count]):raise ValueError(f'{qid} incomplete labels: {labels}')
                    choices={}
                    for l,w in labels.items():
                        samecol=[z for z in labels.values() if (level==1 and n>=31 or abs(z[0]-w[0])<20) and z[1]>w[1]+10]
                        bottom=min([z[1]-3 for z in samecol],default=rect[3])
                        right=rect[2] if level==1 and n>=31 else min([z[0]-3 for z in labels.values() if z[0]>w[0]+25],default=rect[2])
                        pieces=[re.sub(r'[^\u4e00-\u9fff0-9，。？！、：；（）%]','',z[4]) for z in ws if w[0]-2<=z[0]<right and w[1]-3<=z[1]<bottom]
                        choices[l]=''.join(pieces)
                    if not all(choices.values()):raise ValueError(f'{qid} empty extracted choices {choices}')
                entry['options']=[clean(choices[l]) for l in 'ABCDEF'[:count]]
                entry['optionRuby']=[ruby(t,level) for t in entry['options']]
        output[qid]=entry
    print(code,flush=True)
outpath.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
(P/'tmp/hsk134-native-picture-assets.json').write_text(json.dumps(sorted(assets),indent=2)+'\n')
print(f'{len(output)} questions, {len(assets)} pictures')
