import { HSK1_PAPER_CODES, hsk1PaperSlug } from "../../lib/hsk1-paper-codes";
import { HSK2_PAPER_CODES, hsk2PaperSlug } from "../../lib/hsk2-paper-codes";
import { HSK34_PAPER_CODES, hsk34PaperSlug } from "../../lib/hsk34-paper-codes";
import { HSK56_PAPER_CODES, hsk56PaperSlug } from "../../lib/hsk56-paper-codes";

const papers = new Set([
  ...HSK1_PAPER_CODES.map(hsk1PaperSlug),
  ...HSK2_PAPER_CODES.map(hsk2PaperSlug),
  ...HSK34_PAPER_CODES.map(hsk34PaperSlug),
  ...HSK56_PAPER_CODES.map(hsk56PaperSlug),
]);

// During iOS startup Expo may parse "exam" as the URL host; warm links
// include it in the path. Normalize both before the native router parses them.
// Only a registered bare paper can be recovered, and only to its overview.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  // For the same reason, a cold writing-drill handoff can lose "learn".
  // Only recover this exact route; the lesson API validates the exercise.
  const characters = /^(?:mandario:\/\/\/?|\/?)(?:learn\/)?characters\/?(\?[^#]*)$/.exec(path);
  if (characters && new URLSearchParams(characters[1]).has("drill")) return "/learn/characters" + characters[1];
  const match = /^(?:mandario:\/\/\/?|\/?)(exam\/)?(hsk-[1-6]-[a-z0-9-]+)(\/(?:start|attempt))?\/?([?#].*)?$/.exec(path);
  if (!match || !papers.has(match[2]) || (!match[1] && match[3])) return path;
  return "/exam/" + match[2] + (match[3] ?? "") + (match[4] ?? "");
}
