"""Precompute Chinese-English review translations with a local CTranslate2 model.

Usage: python translate-review-content.py MODEL_DIRECTORY
Requires ctranslate2 and sentencepiece. Outputs are machine translations; source
Chinese and original question images remain available for comparison.
"""
import json, re, sys, subprocess
from pathlib import Path
import ctranslate2
import sentencepiece
P = Path(__file__).resolve().parents[1]
root = Path(sys.argv[1])
source = sentencepiece.SentencePieceProcessor(model_file=str(root/'source.spm'))
target = sentencepiece.SentencePieceProcessor(model_file=str(root/'target.spm'))
translator = ctranslate2.Translator(str(root), device='cpu', compute_type='int8', inter_threads=1, intra_threads=4)
cache_path = P/'tmp/hsk56-audit/translation-cache.json'
cache = json.loads(cache_path.read_text()) if cache_path.exists() else {}
data = json.loads((P/'tmp/hsk56-audit/review-source.json').read_text())
def parts(text):
    text = re.sub(r'(?<![A-Za-z])([A-F])(?=\s*[\u4e00-\u9fff])', r'\n\1: ', text)
    fragments=[s.strip() for s in re.split(r'(?<=[。！？；])|\n',text) if s.strip()]
    return [part.strip() for s in fragments for part in (re.split(r'(?<=[，,])',s) if len(s)>180 else [s]) if part.strip()]
def sentences(text):
    return [(re.match(r'^(男|女|问|[A-F])(?:[：:.、．]|\s+)\s*', s), s) for s in parts(text)]
def body(match,s):
    return s[match.end():] if match else s
texts = list(dict.fromkeys(body(m,s) for q in data.values() for u in q['units'] for m,s in sentences(u['chinese']) if body(m,s) not in cache))
for i in range(0,len(texts),32):
    batch=texts[i:i+32]
    results=translator.translate_batch([source.encode(s,out_type=str)+['</s>'] for s in batch],beam_size=3,max_decoding_length=256,repetition_penalty=1.1)
    for s,r in zip(batch,results): cache[s]=target.decode(r.hypotheses[0])
    cache_path.write_text(json.dumps(cache,ensure_ascii=False))
    if i%320==0: print(f'{i}/{len(texts)} sentences',flush=True)
corrections = json.loads((P/'content/review-sources/english-corrections.json').read_text())
corrections.update(json.loads((P/'content/review-sources/hsk56-english-corrections.json').read_text()))
cache.update(corrections)
cache.update({re.sub(r'\s+', '', key): value for key,value in corrections.items()})
labels={'男':'Man','女':'Woman','问':'Question'}
for q in data.values():
    for u in q['units']:
        u['english']='\n'.join((labels.get(m[1],m[1])+': ' if m else '')+cache[body(m,s)] for m,s in sentences(u['chinese']))
    for u in q['units']:
        if not re.search(r'[A-Za-z]',u['english']): u['english']='Answer: '+u['english']
        if ('元' in u['chinese'] or '块钱' in u['chinese'] or re.fullmatch(r'\d+\s*块',u['chinese'])) and '美元' not in u['chinese']:
            u['english']=re.sub(r'\$([0-9,.]+)', r'\1 yuan', u['english'])
    answer=q['correctAnswer']
    completed=next((u for u in q['units'] if u['role']=='completed'),None)
    choice=next((u for u in q['units'] if u['role']=='answer'),None)
    if q.get('correctOrder'):
        q['guide']=f"Correct order: {q['correctOrder']}. Read the reordered passage below to follow how the sentences connect."
    elif completed:
        q['guide']=f"The correct word is {answer}: {q['correctChoice']}. Read the completed sentence below to see how it fits the meaning and word order."
    elif choice:
        q['guide']=f"Correct answer {answer}: {choice['english']} Compare this meaning with the translated {'recording' if q['section']=='LISTENING' else 'passage and question'} below."
    elif len(q['options'])==2:
        q['guide']=f"The source key marks {answer} ({'True: the picture or statement matches' if answer=='A' else 'False: the picture or statement does not match'}). Compare the original picture or statement with the {'recording' if q['section']=='LISTENING' else 'passage'} below."
    else:
        q['guide']=f"The source key selects option {answer}. Match the meaning of the translated {'recording' if q['section']=='LISTENING' else 'sentence'} below to that option in the original question."
    q['translationMethod']='machine'
destination=P/'content/hsk56-answer-review.json'
temporary=destination.with_suffix('.json.tmp')
temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
temporary.replace(destination)
subprocess.run(['node', '--import', 'tsx', 'scripts/finalize-hsk56-review-signatures.ts'], cwd=P, check=True)
print(f'Wrote {len(data)} question reviews',flush=True)
