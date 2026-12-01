import { importHskPaper } from "./lib/import-hsk-paper";
import { HSK1_PAPER_CODES, type Hsk1PaperCode } from "../lib/hsk1-paper-codes";

const codeIndex = process.argv.indexOf("--code");
const requestedCode = codeIndex >= 0 ? process.argv[codeIndex + 1] : undefined;
const codes: Hsk1PaperCode[] = requestedCode
  ? HSK1_PAPER_CODES.filter(code => code === requestedCode)
  : [...HSK1_PAPER_CODES];
if (requestedCode && codes.length === 0) throw new Error(`Unsupported HSK 1 paper code: ${requestedCode}`);
for (const code of codes) await importHskPaper(code);
