"""Prepare local OCR geometry/text for image-only imported question PDFs."""
import json,re
from pathlib import Path
from rapidocr_onnxruntime import RapidOCR
from PIL import Image
P=Path(__file__).resolve().parents[1]
cache=P/'tmp/scanned-question-pages.json'
output=json.loads(cache.read_text()) if cache.exists() else {}
engine=RapidOCR(intra_op_num_threads=2,inter_op_num_threads=1)
for code in ['h11224','h11225','h11226','h11555d']:
    paper=json.loads((P/f'content/exams/{code}/paper.json').read_text())
    for url in sorted({u for q in paper['questions'] for u in q['presentation']['imageUrls']}):
        if url in output:continue
        path=P/f'storage/exams/{code}'/url.split('/')[-1]
        result,_=engine(str(path))
        width,height=Image.open(path).size
        output[url]={'size':[width,height],'lines':result or []}
        cache.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
        print(url,len(result or []),flush=True)
