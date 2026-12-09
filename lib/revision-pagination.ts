export type RevisionPage = { section: number; start: number; end: number };

/** Pack complete study blocks, never mixing topics or splitting an example. */
export function paginateRevisionBlocks(heights: number[][], availableHeight: number | number[], gap = 0): RevisionPage[] {
  const pages: RevisionPage[] = [];
  heights.forEach((blocks, section) => {
    const capacity = typeof availableHeight === "number" ? availableHeight : availableHeight[section];
    let start = 0;
    let used = 0;
    blocks.forEach((height, index) => {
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
