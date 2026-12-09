export type RevisionPage = { section: number; start: number; end: number; continuation?: { column: number; count: number } };

/** Pack complete study blocks, never mixing topics or splitting an example. */
export function paginateRevisionBlocks(heights: number[][], availableHeight: number | number[], gap = 0, columns?: number[][]): RevisionPage[] {
  const pages: RevisionPage[] = [];
  heights.forEach((blocks, section) => {
    const capacity = typeof availableHeight === "number" ? availableHeight : availableHeight[section];
    let start = 0;
    let used = 0;
    blocks.forEach((height, index) => {
      const count = columns?.[section][index] ?? 1;
      if (count > 1) {
        if (index > start) pages.push({ section, start, end: index });
        for (let column = 0; column < count; column++) {
          pages.push({ section, start: index, end: index + 1, continuation: { column, count } });
        }
        start = index + 1;
        used = 0;
        return;
      }
      if (index > start && used + gap + height > capacity) {
        pages.push({ section, start, end: index });
        start = index;
        used = 0;
      }
      used += index === start ? height : gap + height;
    });
    if (start < blocks.length) pages.push({ section, start, end: blocks.length });
  });
  return pages;
}
