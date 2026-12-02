"""Read original PDF table cells without clipping wrapped text."""
import re
def original_table_cells(doc,pn):
    page=doc[pn-1];originals={ref:doc.xref_stream(ref) for ref in page.get_contents()}
    number=rb'(-?[0-9]+(?:\.[0-9]+)?)'
    rectangle=re.compile(number+rb'\s+'+number+rb'\s+'+number+rb'\s+'+number+rb'\s+re\s+W\*?\s+n\s*$')
    blocks=re.compile(rb'\bBT\b.*?\bET\b',re.S)
    locations={};rectangles=set()
    for ref,stream in originals.items():
        for match in blocks.finditer(stream):
            clip=rectangle.search(stream[max(0,match.start()-250):match.start()])
            if clip:
                rect=tuple(float(v) for v in clip.groups());locations[ref,match.start()]=rect;rectangles.add(rect)
    result=[]
    for rect in rectangles:
        for ref,stream in originals.items():
            # Preserve font/text state in suppressed blocks. Later numeric text
            # can inherit it across BT/ET and graphics-state save/restore calls.
            filtered=blocks.sub(lambda m:m[0] if locations.get((ref,m.start()))==rect else re.sub(rb'\[.*?\]\s*TJ',b'[] TJ',m[0],flags=re.S),stream)
            doc.update_stream(ref,re.sub(rb'\bW\*?\s+n\b',b'',filtered))
        page=doc.reload_page(page)
        lines=[]
        for line in page.get_text(sort=False).splitlines():
            line=line.strip()
            if re.search(r'[\u4e00-\u9fff]',line) or re.fullmatch(r'[0-9ABC\s．.、：:（）()%-]+',line):lines.append(line)
        text=re.sub(r'\s+','',''.join(lines))
        if re.match(r'^[ABC](?:[\u4e00-\u9fff0-9])',text):
            result.append((text[0],text[1:],page.rect.height-rect[1]-rect[3]/2))
    for ref,stream in originals.items():doc.update_stream(ref,stream)
    if rectangles:doc.reload_page(page)
    return result
