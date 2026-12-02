"""OCR-backed PDF page adapter for audited image-only HSK 1 papers."""
import json,re
from pathlib import Path
P=Path(__file__).resolve().parents[2]

class ScannedPage:
    def __init__(self,page,url):
        self.page=page;self.rect=page.rect
        cache=json.loads((P/'tmp/scanned-question-pages.json').read_text())[url]
        width,height=cache['size'];self.words=[]
        for i,(points,text,confidence) in enumerate(cache['lines']):
            xs=[p[0]*self.rect.width/width for p in points];ys=[p[1]*self.rect.height/height for p in points]
            self.words.append((min(xs),min(ys),max(xs),max(ys),text,0,i,0))
        self.words.sort(key=lambda w:(w[1],w[0]))
        self.is_scanned=True
    def get_text(self,mode=None,**kwargs):
        if mode=='words':return self.words
        return '\n'.join(w[4] for w in self.words)
    def get_image_info(self):return []

def scanned_anchors(page,expected):
    result={}
    for w in page.get_text('words'):
        m=re.match(r'^(\d{1,2})(?:[．.、]|$)',w[4])
        if m and int(m[1]) in expected and w[0]<page.rect.width*.32:
            result[int(m[1])]=list(w[:4])
    if not result and expected == [6,7,8]:
        # Faint numerals are not recognized in two scans. Four vertically
        # aligned B labels mark the example and the three answerable rows.
        labels=[w for w in page.words if w[4]=='B' and .4*page.rect.width<w[0]<.65*page.rect.width]
        if len(labels)!=4:raise ValueError(f'Cannot resolve scanned picture rows: {len(labels)} labels')
        for n,w in zip(expected,labels[1:]):
            y=w[1]-page.rect.height*.06
            result[n]=[page.rect.width*.17,y,page.rect.width*.2,y+page.rect.height*.02]
    if not result:raise ValueError(f'No scanned anchors for {expected}')
    known=sorted(result)
    spacing=(result[known[-1]][1]-result[known[0]][1])/(known[-1]-known[0]) if len(known)>1 else None
    if spacing is None:
        # The two-row continuation of listening part 2 uses the same spacing as
        # the preceding three-row page (audited on all three supplied scans).
        spacing=page.rect.height*.1715
    for n in expected:
        if n not in result:
            nearest=min(known,key=lambda k:abs(k-n));box=result[nearest]
            delta=(n-nearest)*spacing
            result[n]=[box[0],box[1]+delta,box[2],box[3]+delta]
    return sorted(result.items(),key=lambda r:r[1][1])
