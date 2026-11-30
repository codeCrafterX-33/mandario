import { importHskPaper } from "./lib/import-hsk-paper";
import { HSK2_PAPER_CODES, type Hsk2PaperCode } from "../lib/hsk2-paper-codes";

const codeIndex = process.argv.indexOf("--code");
const requestedCode = codeIndex >= 0 ? process.argv[codeIndex + 1] : undefined;
const codes: Hsk2PaperCode[] = requestedCode
  ? HSK2_PAPER_CODES.filter(code => code === requestedCode)
  : [...HSK2_PAPER_CODES];

if (requestedCode && codes.length === 0) {
  throw new Error(`Unsupported HSK 2 paper code: ${requestedCode}`);
}

for (const code of codes) await importHskPaper(code);
