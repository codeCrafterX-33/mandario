"""Question-focused original-paper crops for all imported HSK 1 and 4 papers.

Keep shared matching banks/passages, but separate worked examples and neighboring
questions. Do not modify source manifests, options, answer keys or attempts.
"""
import json, re, os
from pathlib import Path
import pymupdf
from lib.question_media import anchors, bank_rect, content_bottom, crop
from lib.scanned_question_text import ScannedPage, scanned_anchors
P=Path(__file__).resolve().parents[1]
R=Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')

def ranges(page):
    out=[]
    for w in page.get_text('words'):
        m=re.match(r'^(\d{1,3})[-－–—](\d{1,3})[．.、]',w[4])
        if m: out.append((int(m[1]),int(m[2]),list(w[:4])))
    return out

def row_images(page,box,items):
    cy=(box[1]+box[3])/2
    result=[]
    for im in page.get_image_info():
        r=im['bbox']; iy=(r[1]+r[3])/2
        if abs(iy-cy)<85 and not any(abs(iy-(b[1]+b[3])/2)<abs(iy-cy) for _,b in items):result.append(r)
    return result

def row_top(page,box,items,level):
    if getattr(page,'is_scanned',False) and (items[0][0]<=10 or 21<=items[0][0]<=25):
        centers=sorted((b[1]+b[3])/2 for _,b in items)
        spacing=min(b-a for a,b in zip(centers,centers[1:])) if len(centers)>1 else page.rect.height*.1
        return (box[1]+box[3])/2-spacing/2+3
    pics=row_images(page,box,items) if level==1 else []
    return min([box[1]-17]+[r[1]-5 for r in pics])

for level in (1,4):
    rows=json.loads((P/'docs/hsk134-audit'/('hsk1-source-map.json' if level==1 else 'hsk34-source-map.json')).read_text())
    media,examples,audit={},{},[]
    checkpoint=P/f'tmp/hsk{level}-media-build.json'
    if os.environ.get('RESUME_MEDIA_BUILD')=='1' and checkpoint.exists():
        previous=json.loads(checkpoint.read_text());media,examples,audit=previous['media'],previous['examples'],previous['audit']
    for source in rows:
        if level==4 and source['level']!=4:continue
        code=source['code'];paper=json.loads((P/f'content/exams/{code.lower()}/paper.json').read_text())
        if all(q['id'] in media for q in paper['questions']):continue
        slug=paper['slug'];directory=P/f'storage/exams/{code.lower()}'
        doc=pymupdf.open(R/f'HSK{level}级真题 {34 if level==1 else 32}套'/source.get('sourceFolder',source.get('folder'))/source['questionPdf'])
        urls=sorted({u for q in paper['questions'] for u in q['presentation']['imageUrls']})
        pages={int(re.search(r'-page-(\d+)',u)[1]):(doc[min(len(doc)-1, int(re.search(r'-page-(\d+)',u)[1])-(2 if code=='H11555D' and int(re.search(r'-page-(\d+)',u)[1])>=5 else 1))],u) for u in urls}
        if code in ('H11224','H11225','H11226'):
            pages={pn:(ScannedPage(pg,url),url) for pn,(pg,url) in pages.items()}
        if code=='H11555D':
            pg,url=pages[4]
            pages[4]=(ScannedPage(pg,url),url)
        pa={pn:anchors(pg) for pn,(pg,_) in pages.items()}
        if code=='H11555D':pa[4]=scanned_anchors(pages[4][0],[9,10])
        if code in ('H11224','H11225','H11226'):
            for start, pns in source['pageGroups'].items():
                start=int(start)
                for i,pn in enumerate(pns):
                    expected=list(range(start,start+5)) if len(pns)==1 else (list(range(6,9)) if i==0 else [9,10])
                    pa[pn]=scanned_anchors(pages[pn][0],expected)
        if code == 'H10902':
            for pn, items in pa.items():
                seen=False
                for i,(n,box) in enumerate(items):
                    if n==28:
                        if seen: items[i]=(29,box)
                        seen=True
        group_starts=[1,6,11,16,21,26,31,36] if level==1 else [1,11,26,46,51,56,66]
        example_groups={}
        for first in group_starts:
            candidates=[(pn,pg,url,b) for pn,(pg,url) in pages.items() for n,b in pa[pn] if n==first]
            if len(candidates)!=1:raise ValueError(f'{code} group {first}: {len(candidates)} anchors')
            pn,pg,url,box=candidates[0];words=pg.get_text('words')
            markers=[w for w in words if '例如' in w[4] and w[1]<box[1]]
            if not markers:continue
            marker=markers[-1];top=marker[1]-17;right=pg.rect.width*.9
            if level==1 and first in (1,6,21):
                headers=[w[3] for w in words if re.search(r'第\s*\d+[-－–]\d+',w[4]) and w[1]<marker[1]]
                top=max(headers,default=pg.rect.height*.17)+8
            if level==1 and first==31:
                labels=[w for w in words if re.match(r'^[A-F](?:[．.、]|$|[\u4e00-\u9fff])',w[4]) and w[0]>pg.rect.width*.55]
                if labels:
                    bank_x=next((w[0] for w in labels if w[4].startswith('A')),max(w[0] for w in labels))
                    labels=[w for w in labels if w[0]>=bank_x-8]
                if not labels:raise ValueError(f'{code}: no right-hand choice bank')
                right=min(w[0] for w in labels)-14
            rect=[pg.rect.width*.14,top,right,row_top(pg,box,pa[pn],level)]
            filename=f"{url.split('/')[-1].split('-page-')[0]}-example-{first}.webp"
            crop(directory/url.split('/')[-1],rect,pg,directory/filename)
            example_groups[first]=[f'/api/exam-media/{slug}/{filename}']
        for q in paper['questions']:
            n=q['presentation']['number'];section=q['section'].lower();first=max(a for a in group_starts if a<=n)
            regions=[]
            candidates=[(pn,pg,url,b) for pn,(pg,url) in pages.items() if f'/{section}-page-' in url for number,b in pa[pn] if number==n]
            if level==4 and not candidates:
                shared=[(pn,pg,url,a,b,r) for pn,(pg,url) in pages.items() if f'/{section}-page-' in url for a,b,r in ranges(pg) if a<=n<=b]
                if len(shared)!=1:raise ValueError(f'{code} Q{n}: shared source ambiguous {len(shared)}')
                pn,pg,url,a,b,box=shared[0]
                end=min([r[1]-12 for x,y,r in ranges(pg) if x>a]+[content_bottom(pg)])
                stars=sorted([w for w in pg.get_text('words') if '★' in w[4] and box[3]<w[1]<end],key=lambda w:w[1])
                if len(stars)!=b-a+1:raise ValueError(f'{code} Q{n}: expected {b-a+1} question stars, got {len(stars)}')
                regions.append((pg,url,[pg.rect.width*.14,box[1]-5,pg.rect.width*.9,stars[0][1]-5],'shared-passage'))
                index=n-a;bottom=stars[index+1][1]-10 if index+1<len(stars) else end
                regions.append((pg,url,[pg.rect.width*.14,stars[index][1]-5,pg.rect.width*.9,bottom],'question-prompt'))
            else:
                if len(candidates)!=1:raise ValueError(f'{code} Q{n}: expected single anchor, got {len(candidates)}')
                pn,pg,url,box=candidates[0];items=pa[pn];words=pg.get_text('words')
                next_top=[row_top(pg,b,items,level) for number,b in items if number>n and b[1]>box[1]+4]
                headers=[w[1]-10 for w in words if w[1]>box[3]+5 and (re.search(r'第\s*[一二三四五六七八九十\d]+\s*部分',w[4]) or re.search(r'第\s*\d+[-－–]\d+',w[4]))]
                headers += [r[1]-10 for a,b,r in ranges(pg) if a>n and r[1]>box[3]+5]
                bottom=min(next_top+headers+[content_bottom(pg)])
                right=pg.rect.width*.9
                if level==1 and first==31:
                    labels=[w for w in words if re.match(r'^[A-F](?:[．.、]|$|[\u4e00-\u9fff])',w[4]) and w[0]>pg.rect.width*.55]
                    if labels:
                        bank_x=next((w[0] for w in labels if w[4].startswith('A')),max(w[0] for w in labels))
                        labels=[w for w in labels if w[0]>=bank_x-8]
                    if not labels:raise ValueError(f'{code} Q{n}: missing side bank')
                    x=min(w[0] for w in labels)-14
                    regions.append((pg,url,[x,min(w[1] for w in labels)-17,pg.rect.width*.9,max(w[3] for w in labels)+6],'shared-choice-bank'))
                    right=x-5
                if (level==1 and first in (11,26,36)) or (level==4 and first in (46,51)):
                    bank=[]
                    for bpn,(bpg,burl) in pages.items():
                        if f'/{section}-page-' not in burl:continue
                        bi=[(v,r) for v,r in pa[bpn] if first<=v<=first+4]
                        if bi:
                            rect=bank_rect(bpg,bi)
                            if rect:bank.append((bpg,burl,rect,'shared-choice-bank'))
                    if not bank:raise ValueError(f'{code} Q{n}: missing top bank')
                    regions.extend(bank)
                if not(level==1 and first==11):
                    regions.append((pg,url,[pg.rect.width*.14,row_top(pg,box,items,level),right,bottom],'question-prompt'))
            images=[]
            for i,(pg,url,rect,purpose) in enumerate(regions,1):
                filename=f'{section}-question-{n}-{i}.webp'
                normalized=crop(directory/url.split('/')[-1],rect,pg,directory/filename)
                images.append(f'/api/exam-media/{slug}/{filename}')
                audit.append({'questionId':q['id'],'source':url,'crop':normalized,'purpose':purpose,'output':images[-1]})
            if not images:raise ValueError(f'{code} Q{n}: no images')
            media[q['id']]={'sourceImages':q['presentation']['imageUrls'],'images':images}
            if level==4:
                media[q['id']]['part']={1:'Listening · Part 1 · True or false',11:'Listening · Part 2 · Short dialogues',26:'Listening · Part 3 · Dialogues and passages',46:'Reading · Part 1 · Choose the missing word',51:'Reading · Part 1 · Choose the missing word',56:'Reading · Part 2 · Sentence order',66:'Reading · Part 3 · Passage comprehension'}[first]
            if first in example_groups:examples[q['id']]=example_groups[first]
        (P/f'tmp/hsk{level}-media-build.json').write_text(json.dumps({'media':media,'examples':examples,'audit':audit},ensure_ascii=False))
        print(f'{code}: {len(paper["questions"])} questions',flush=True)
    (P/f'content/hsk{level}-question-media.json').write_text(json.dumps(media,ensure_ascii=False,indent=2)+'\n')
    (P/f'content/hsk{level}-question-examples.json').write_text(json.dumps(examples,ensure_ascii=False,indent=2)+'\n')
    (P/f'docs/hsk134-audit/hsk{level}-question-crops.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
    print(f'HSK {level}: {len(media)} questions, {len(audit)} crops',flush=True)
