"""Build native-text HSK 5/6 listening/reading practice; fail closed on incomplete sources."""
import json,re,math,subprocess,hashlib
from pathlib import Path
import pymupdf as fitz
ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')
AUDIT=ROOT/'tmp/hsk56-audit';AUDIT.mkdir(parents=True,exist_ok=True)
cache=AUDIT/'pdfs.json'
if not cache.exists():
 rows=[]
 for level in (5,6):
  for folder in sorted(SOURCE.glob(f'HSK{level}*')):
   for pdf in sorted(folder.rglob('*.pdf')):
    with fitz.open(pdf) as doc:rows.append(dict(level=level,path=str(pdf),pages=[p.get_text(sort=True) for p in doc]))
 cache.write_text(json.dumps(rows,ensure_ascii=False))
rows=json.loads(cache.read_text())
Q=re.compile(r'(?m)^\s*(\d{1,3})\s*[．.、]\s*')
GROUP=re.compile(r'(?m)^\s*(\d{2,3})\s*[-－–—]\s*(\d{2,3})\s*[．.、]\s*')
OPT=re.compile(r'(?<![A-Za-z])([A-E])(?:[．.、]\s*|\s+|(?=[《“‘（]))(?=\S)')
def clean(t):
 t=re.sub(r'(?m)^\s*H\d{5}[A-D]?(?:\s*[-－–]\s*\d+)?\s*$','',t)
 t=re.sub(r'\n\s*[-－–]\s*\d+\s*$','',t)
 t=re.sub(r'(?m)^\s*(?:第[一二三四]部分|第\s*\d+\s*[-－–—～~]\s*\d+\s*题[：:].*|[一二三]\s*、\s*[听阅书]\s*[力读写])\s*$','',t)
 return re.sub(r'\n{3,}', '\n\n', t).strip()
def options(t,count):
 matches=list(OPT.finditer(t)); candidates=[]
 for i,m in enumerate(matches):
  if m[1]!='A':continue
  bank=matches[i:i+count]
  if ''.join(x[1] for x in bank)!='ABCDE'[:count]:continue
  values=[clean(t[x.end():bank[j+1].start() if j+1<count else len(t)]) for j,x in enumerate(bank)]
  if all(values) and not any(re.search(r'卷答案|听力材料',x) for x in values):candidates.append((m.start(),values))
 if len(candidates)!=1:raise ValueError(f'expected one {count}-choice bank, got {len(candidates)}: {t[:80]!r} ... {t[-220:]!r}')
 return candidates[0]
def parts(level,n):
 if level==5:return 'Listening · Part 1 · Short conversations' if n<=20 else 'Listening · Part 2 · Conversations and passages' if n<=45 else 'Reading · Part 1 · Fill in the blanks' if n<=60 else 'Reading · Part 2 · Match the meaning' if n<=70 else 'Reading · Part 3 · Passage comprehension'
 return 'Listening · Part 1 · Match the statement' if n<=15 else 'Listening · Part 2 · Interviews' if n<=30 else 'Listening · Part 3 · Passages' if n<=50 else 'Reading · Part 1 · Find the faulty sentence' if n<=60 else 'Reading · Part 2 · Fill in the blanks' if n<=70 else 'Reading · Part 3 · Sentence completion' if n<=80 else 'Reading · Part 4 · Passage comprehension'
def build(record):
 level=record['level'];limit=90 if level==5 else 100;listen=45 if level==5 else 50
 doc=fitz.open(record['path']); pages=record['pages'];start=next(i for i,p in enumerate(pages) if re.search(r'(?m)^\s*1\s*[．.、]\s*A\s',p))
 rstart=next(i for i in range(start+1,len(pages)) if re.search(r'二\s*、\s*阅\s*读',pages[i]))
 end=next((i for i in range(rstart+1,len(pages)) if re.search(r'三\s*、\s*书\s*写|卷答案|卷听力材料',pages[i])),len(pages))
 result={}
 for i in range(start,rstart):
  page=doc[i]
  # Listening choices use two independent columns. Read each in its own geometry.
  for left,right in [(0,page.rect.width/2),(page.rect.width/2,page.rect.width)]:
   t=clean(page.get_text(clip=fitz.Rect(left,0,right,page.rect.height-60),sort=True)); matches=list(Q.finditer(t))
   for j,m in enumerate(matches):
    n=int(m[1]);
    if not 1<=n<=listen:continue
    block=t[m.end():matches[j+1].start() if j+1<len(matches) else len(t)]
    _,bank=options(block,4)
    if n in result:raise ValueError(f'duplicate listening {n}')
    result[n]=dict(options=bank,body='',page=i+1)
 text='\n\n'.join(clean(p) for p in pages[rstart:end]);events=sorted([(m.start(),m.end(),int(m[1]),int(m[2])) for m in GROUP.finditer(text)]+[(m.start(),m.end(),int(m[1]),None) for m in Q.finditer(text)])
 context='';group_end=0
 for i,(a,b,n,last) in enumerate(events):
  block=clean(text[b:events[i+1][0] if i+1<len(events) else len(text)])
  if not listen<n<=limit:continue
  if last is not None:
   if level==6 and 71<=n<=80:
    pos,bank=options(block,5)
    for number in range(n,last+1):result[number]=dict(options=bank,body=clean(block[:pos]),page=None)
   else:context=block;group_end=last
   continue
  if n>group_end:context=''
  pos,bank=options(block,4)
  body=clean('\n\n'.join(x for x in [context,block[:pos]] if x))
  if n in result:raise ValueError(f'duplicate reading {n}')
  result[n]=dict(options=bank,body=body,page=None)
 if set(result)!=set(range(1,limit+1)):raise ValueError(f'missing questions {sorted(set(range(1,limit+1))-set(result))}')
 if any('\ufffd' in json.dumps(q,ensure_ascii=False) for q in result.values()):raise ValueError('replacement glyph in source')
 return result
reports=[];built=[]
for level in [5,6]:
 folders=sorted({Path(r['path']).parent.name for r in rows if r['level']==level})
 for folder in folders:
  if not re.fullmatch(r'[56]\d{4}[A-D]?',folder):continue
  limit=90 if level==5 else 100;listen=45 if level==5 else 50;code='H'+folder;slug=f'hsk-{level}-{code.lower()}'
  sources=[r for r in rows if r['level']==level and Path(r['path']).parent.name==folder]
  keys=[]
  for r in sources:
   # Only answer pages, never the numbered options in the question pages.
   ps=r['pages'];anchor=next((i for i,p in enumerate(ps) if re.search(r'卷答案|样卷答案|参考答案',p)),None)
   t='\n'.join(ps[anchor:]) if anchor is not None else '\n'.join(ps) if '答案' in Path(r['path']).name or Path(r['path']).stem=='Answers' else ''
   answers={int(n):a for n,a in re.findall(r'(?<!\d)(\d{1,3})\s*[．.、]\s*([A-E])(?=\s|$)',t) if 1<=int(n)<=limit}
   if len(answers)==limit:keys.append((r['path'],answers))
  if not keys:reports.append(dict(code=code,status='blocked',reason='No complete machine-readable answer key'));continue
  if any(k[1]!=keys[0][1] for k in keys):reports.append(dict(code=code,status='blocked',reason='Conflicting answer keys'));continue
  attempts=[];question_data=None;selected=None
  for r in sorted(sources,key=lambda r:('级真题' not in r['path'],len(r['pages']))):
   try:question_data=build(r);selected=r;break
   except (ValueError,StopIteration) as e:attempts.append(f'{Path(r["path"]).name}: {e}')
  if not selected:reports.append(dict(code=code,status='blocked',reason=attempts));continue
  audio_candidates=sorted(set(p for base in SOURCE.glob(f'HSK{level}*') for p in (base/folder).glob('*') if p.suffix.lower() in ['.mp3','.wma','.wav']),key=lambda p:(p.suffix.lower()!='.mp3',not p.name.startswith(code)))
  if not audio_candidates:reports.append(dict(code=code,status='blocked',reason='No source recording'));continue
  audio=audio_candidates[0]
  try:duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(audio)],text=True).strip())
  except Exception:reports.append(dict(code=code,status='blocked',reason='Unreadable recording'));continue
  questions=[]
  for n in range(1,limit+1):
   q=question_data[n];part=parts(level,n);section='LISTENING' if n<=listen else 'READING';ans=keys[0][1][n]
   if ord(ans)-65>=len(q['options']):raise ValueError(f'{code} Q{n}: answer outside bank')
   if section=='READING' and not q['body'] and not(level==6 and n<=60):raise ValueError(f'{code} Q{n}: missing reading passage')
   presentation=dict(number=n,part=part)
   if q['body']:q['body']=re.sub(r'(?<!\n)\n(?!\n)\s*','',q['body'])
   if q['body']:presentation['body']=[dict(text=re.sub(r'(?<=\S)[ \t]{3,}(?=\S)', '（　）', q['body']) if level==6 and 61<=n<=70 else q['body'])]
   questions.append(dict(id=f'{code.lower()}-q{n:03}',section=section,questionText=('Listen and choose the correct answer.' if section=='LISTENING' else 'Choose the sentence with an error.' if level==6 and n<=60 else f'Choose the best answer for question {n}.'),options=q['options'],correctAnswer=ans,explanation=f'The source answer key gives {ans} for question {n}.',presentation=presentation))
  paper=dict(code=code,slug=slug,title=f'HSK {level} · {code} Listening and Reading Practice',level=level,questionCount=limit,paperConfig=dict(code=code,audioUrl=f'/api/exam-media/{slug}/listening.mp3',listeningSeconds=math.ceil(duration),transferSeconds=300,readingSeconds=(45 if level==5 else 50)*60),questions=questions)
  out=ROOT/'content/exams'/code.lower();out.mkdir(parents=True,exist_ok=True);(out/'paper.json').write_text(json.dumps(paper,ensure_ascii=False,indent=2)+'\n')
  built.append(dict(code=code,level=level,questionSource=selected['path'],answerSource=keys[0][0],audioSource=str(audio),audioSeconds=duration,questionCount=limit,sourceSha256=hashlib.sha256(Path(selected['path']).read_bytes()).hexdigest()))
  reports.append(dict(code=code,status='ready',questions=limit));print(code,'ready',flush=True)
(AUDIT/'report.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2));(AUDIT/'sources.json').write_text(json.dumps(built,ensure_ascii=False,indent=2));print('Ready',len(built),'blocked',len(reports)-len(built))
