"""Publish only papers passing text, answer, recording and transcript gates."""
import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];audit=ROOT/'tmp/hsk56-audit'
audio=json.loads((audit/'audio-ready.json').read_text());transcripts=json.loads((audit/'transcript-report.json').read_text());transcript_codes={r['code'] for r in transcripts if not r['missing']};ready=[r for r in audio if r['code'] in transcript_codes];codes=[r['code'] for r in ready]
(ROOT/'lib/hsk56-paper-codes.ts').write_text('export const HSK56_PAPER_CODES = '+json.dumps(codes)+' as const;\nexport type Hsk56PaperCode = typeof HSK56_PAPER_CODES[number];\nexport function hsk56PaperSlug(code: Hsk56PaperCode) { return `hsk-${code[1]}-${code.toLowerCase()}`; }\n')
all_sources=json.loads((audit/'sources.json').read_text())
for r in all_sources:
 if r['code'] not in codes:
  p=ROOT/'content/exams'/r['code'].lower()/'paper.json';p.unlink(missing_ok=True)
  if p.parent.exists() and not any(p.parent.iterdir()):p.parent.rmdir()
reviews=json.loads((audit/'review-source.json').read_text());reviews={k:v for k,v in reviews.items() if k.split('-')[0].upper() in codes};(audit/'review-source.json').write_text(json.dumps(reviews,ensure_ascii=False,indent=2))
pdfs=json.loads((audit/'pdfs.json').read_text());source_map=[]
for r in ready:
 record=next(x for x in pdfs if x['path']==r['answerSource']);ps=record['pages'];start=next((i for i,p in enumerate(ps) if re.search(r'卷答案|样卷答案|参考答案',p)),0)
 answers={int(n):a for n,a in re.findall(r'(?<!\d)(\d{1,3})\s*[．.、]\s*([A-E])(?=\s|$)','\n'.join(ps[start:])) if 1<=int(n)<=r['questionCount']}
 if set(answers)!=set(range(1,r['questionCount']+1)):raise ValueError(f'{r["code"]}: incomplete answer audit')
 source_map.append(dict(code=r['code'],level=r['level'],questionSource=str(Path(r['questionSource']).relative_to('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')),answerSource=str(Path(r['answerSource']).relative_to('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')),sourceSha256=r['sourceSha256'],answers=''.join(answers[n] for n in range(1,r['questionCount']+1))))
(ROOT/'docs/hsk56-audit/source-map.json').write_text(json.dumps(source_map,ensure_ascii=False,indent=2)+'\n')
(audit/'audio-assets.json').write_text(json.dumps([f'/api/exam-media/hsk-{r["level"]}-{r["code"].lower()}/listening.mp3' for r in ready]))
report=json.loads((audit/'report.json').read_text());audio_failed={r['code']:r['reason'] for r in json.loads((audit/'audio-blocked.json').read_text())}
for row in report:
 if row['code'] in codes:row['status']='published-ready'
 elif row['status']=='ready':row.update(status='blocked',reason=audio_failed.get(row['code'],'No complete verified listening transcript for bilingual review'))
(ROOT/'docs/hsk56-audit/report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('Ready:',len(ready),'papers,',len(reviews),'questions')
