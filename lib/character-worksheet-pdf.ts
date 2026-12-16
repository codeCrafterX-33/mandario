import sharp from "sharp";
import type { renderWorksheet } from "./character-worksheet";

const bytes = (text: string) => Buffer.from(text, "ascii");
const stream = (properties: string, contents: Buffer) => Buffer.concat([
  bytes(`<< ${properties} /Length ${contents.length} >>\nstream\n`), contents, bytes("\nendstream"),
]);

// Every page is a print-resolution reproduction, not a font file.
// No external resources or PDF scripting. PDF coordinates start at bottom left.
function link(rect: number[], url: string) {
  const uri = url.replace(/[\\()]/g, "\\$&");
  return bytes(`<< /Type /Annot /Subtype /Link /Rect [${rect.join(" ")}] /Border [0 0 0] /A << /S /URI /URI (${uri}) >> >>`);
}

type Page = ReturnType<typeof renderWorksheet>;

export async function worksheetPdf(input: Page | readonly Page[]) {
  const pages: readonly Page[] = "svg" in input ? [input] : input;
  if (!pages.length || pages.length > 3) throw new Error("Invalid worksheet page count");
  const kids = pages.map((_,index)=>`${4+index*6} 0 R`).join(" ");
  const objects = [
    bytes("<< /Type /Catalog /Pages 2 0 R >>"),
    bytes(`<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`),
    bytes("<< /Title (Mandario - Character Lab worksheet) /Author (Mandario) >>"),
  ];
  // Render sequentially to cap peak memory even on the maximum-size selection.
  for (const { width, height, svg, url, lessonUrl, licenseUrl } of pages) {
    const { data, info } = await sharp(Buffer.from(svg), { density: 300 })
      .flatten({ background: "white" }).jpeg({ quality: 94, chromaSubsampling: "4:4:4" }).toBuffer({ resolveWithObject: true });
    const page = objects.length+1;
    objects.push(
      bytes(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Sheet ${page+1} 0 R >> >> /Contents ${page+2} 0 R /Annots [${page+3} 0 R ${page+4} 0 R ${page+5} 0 R] >>`),
      stream(`/Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, data),
      stream("",bytes(`q ${width} 0 0 ${height} 0 0 cm /Sheet Do Q`)),
      link([32,48,158,68],url),
      link([162,48,width-32,68],lessonUrl),
      link([32,28,width-32,46],licenseUrl),
    );
  }
  const chunks = [bytes("%PDF-1.4\n%"), Buffer.from([0xe2,0xe3,0xcf,0xd3,10])];
  let offset = chunks[0].length + chunks[1].length;
  let xref = "xref\n0 " + (objects.length+1) + "\n0000000000 65535 f \n";
  objects.forEach((object,index)=>{
    const start = bytes(`${index+1} 0 obj\n`), end = bytes("\nendobj\n");
    xref += String(offset).padStart(10,"0")+" 00000 n \n";
    chunks.push(start, object, end);
    offset += start.length + object.length + end.length;
  });
  chunks.push(bytes(xref + `trailer\n<< /Size ${objects.length+1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${offset}\n%%EOF\n`));
  return Buffer.concat(chunks);
}
