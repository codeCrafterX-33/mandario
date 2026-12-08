/** Fit the original text to the reading area without dropping whitespace or Unicode characters. */
export function paginateNote(content: string, fits: (text: string) => boolean): string[] {
  const characters = Array.from(content);
  const pages: string[] = [];
  let start = 0;
  while (start < characters.length) {
    let low = 1;
    let high = characters.length - start;
    let length = 1;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      if (fits(characters.slice(start, start + middle).join(""))) {
        length = middle;
        low = middle + 1;
      } else high = middle - 1;
    }
    // Prefer a nearby word or paragraph boundary when one is available.
    if (start + length < characters.length) {
      for (let index = length - 1; index >= Math.floor(length * 0.75); index--) {
        if (/\s/.test(characters[start + index])) { length = index + 1; break; }
      }
    }
    pages.push(characters.slice(start, start + length).join(""));
    start += length;
  }
  return pages.length ? pages : [""];
}


/** Ignore taps and vertical scrolling; a left swipe advances, a right swipe goes back. */
export function noteSwipeDirection(start: { x: number; y: number }, end: { x: number; y: number }): -1 | 0 | 1 {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
