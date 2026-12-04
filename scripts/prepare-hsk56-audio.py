"""Decode source recordings and prepare compact browser-compatible audio."""
import json,subprocess,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
rows=json.loads((root/'tmp/hsk56-audit/sources.json').read_text())
ready=[];failed=[]
for row in rows:
 dest=root/'storage/exams'/row['code'].lower()/'listening.mp3';dest.parent.mkdir(parents=True,exist_ok=True)
 if not dest.exists():
  temporary=dest.with_name('.listening.mp3')
  result=subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-xerror','-y','-i',row['audioSource'],'-vn','-c:a','libmp3lame','-b:a','64k',str(temporary)],capture_output=True)
  if result.returncode:
   failed.append(dict(code=row['code'],reason='Source recording failed full decoding'));print(row['code'],'BLOCKED: recording decode failed',flush=True);continue
  temporary.rename(dest)
 actual=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(dest)],text=True).strip())
 if abs(actual-row['audioSeconds'])>max(5,row['audioSeconds']*.01):raise ValueError(f'{row["code"]}: audio duration changed')
 paper_path=root/'content/exams'/row['code'].lower()/'paper.json'
 paper=json.loads(paper_path.read_text());paper['paperConfig']['listeningSeconds']=math.ceil(actual);paper_path.write_text(json.dumps(paper,ensure_ascii=False,indent=2)+'\n')
 ready.append(row)
 print(row['code'],'audio verified',flush=True)
(root/'tmp/hsk56-audit/audio-assets.json').write_text(json.dumps([f'/api/exam-media/hsk-{r["level"]}-{r["code"].lower()}/listening.mp3' for r in ready]))
(root/'tmp/hsk56-audit/audio-ready.json').write_text(json.dumps(ready,ensure_ascii=False,indent=2))
(root/'tmp/hsk56-audit/audio-blocked.json').write_text(json.dumps(failed,indent=2))
