"""Prepare source-grounded advanced exam reviews; never expose transcripts during an attempt."""
import json,re
from pathlib import Path
from pypinyin import lazy_pinyin,Style
ROOT=Path(__file__).resolve().parents[1]
rows=json.loads((ROOT/'tmp/hsk56-audit/pdfs.json').read_text())
sources=json.loads((ROOT/'tmp/hsk56-audit/sources.json').read_text())
def clean(t):
 t=re.sub(r'(?m)^\s*(?:H\d+[A-D]?|HSK\s*\d*)\s*[-－–]\s*\d+\s*$','',t)
 t=re.sub(r'(?m)^\s*[-－]\s*\d+\s*[-－]?\s*$','',t)
 t=re.sub(r'(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])','',t)
 return t.strip()
def transcripts(r):
 ps=r['pages'];start=next((i for i,p in enumerate(ps) if re.search(r'听\s*力\s*(?:材\s*料|文\s*本|原\s*文)',p)),None)
 if start is None:return {}
 end=next((i for i in range(start+1,len(ps)) if re.search(r'卷答案|样卷答案',ps[i])),len(ps))
 text=clean('\n'.join(ps[start:end]));group=re.compile(r'第\s*(\d+)\s*(?:到|[-－–])\s*(\d+)\s*题是根据[^：:\n]+[：:]')
 events=sorted([(m.start(),m.end(),int(m[1]),int(m[2])) for m in group.finditer(text)]+[(m.start(),m.end(),int(m[1]),None) for m in re.finditer(r'(?m)^\s*(\d{1,2})\s*[．.、]\s*',text)])
 context='';last_group=0;result={}
 for i,(a,b,n,last) in enumerate(events):
  body=text[b:events[i+1][0] if i+1<len(events) else len(text)]
  body=re.split(r'第[一二三四]部分|第\s*\d+\s*(?:到|[-－–])\s*\d+\s*题|听力考试现在结束|卷答案',body)[0]
  body=clean(body)
  if last is not None:context=body;last_group=last;continue
  if n>last_group:context=''
  if body and re.search(r'[\u4e00-\u9fff]',body):result[n]=clean((context+'\n问：' if context else '')+body)
 return result
output={};report=[]
for source in sources:
 code=source['code'];limit=45 if source['level']==5 else 50
 candidates=[]
 for r in rows:
  if r['level']!=source['level'] or Path(r['path']).parent.name!=code[1:]:continue
  data=transcripts(r)
  if any(re.search(r'[\u0400-\u1fff\ufffd]',t) for t in data.values()):continue
  candidates.append((sum(n in data for n in range(1,limit+1)),r['path'],data))
 count,path,data=max(candidates,default=(0,'',{}),key=lambda v:v[0])
 missing=[n for n in range(1,limit+1) if n not in data]
 report.append(dict(code=code,matched=count,required=limit,missing=missing,source=path))
 if missing:continue
 paper=json.loads((ROOT/'content/exams'/code.lower()/'paper.json').read_text())
 for q in paper['questions']:
  n=q['presentation']['number'];units=[]
  def add(role,text):
   if not re.search(r'[\u4e00-\u9fff]',text):return
   if role=='passage':text=re.sub(r'(?<!\n)\n(?!\n|\s*[A-E]:)\s*','',text)
   units.append(dict(role=role,chinese=text,pinyin=' '.join(lazy_pinyin(text,style=Style.TONE,errors=lambda s:[s]))))
  if n<=limit:add('transcript',data[n])
  else:
   body='\n'.join(s['text'] for s in q['presentation'].get('body',[]))
   # Error detection has no separate passage: the four sentences are the material.
   add('passage',body or '\n'.join(f'{chr(65+i)}: {o}' for i,o in enumerate(q['options'])))
  add('answer',q['options'][ord(q['correctAnswer'])-65])
  output[q['id']]=dict(section=q['section'],correctAnswer=q['correctAnswer'],options=q['options'],units=units,guide=f"The source key selects {q['correctAnswer']}. Compare the correct choice with the passage or recording below. For error-detection questions, the selected sentence is the one containing an error.")
(ROOT/'tmp/hsk56-audit/review-source.json').write_text(json.dumps(output,ensure_ascii=False,indent=2))
(ROOT/'tmp/hsk56-audit/transcript-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('Reviews',len(output));print('Incomplete transcripts',[(r['code'],r['matched'],r['missing']) for r in report if r['missing']])
