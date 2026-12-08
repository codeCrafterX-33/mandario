// Index zero faces the inside cover. The last leaf may face a blank page.
export function bookSpread(page: number, count: number, wide: boolean) {
  const first = wide && page > 0 && page % 2 === 0 ? page - 1 : page;
  const left = wide && first > 0 ? first : null;
  const rightIndex = left === null ? first : first + 1;
  const right = rightIndex < count ? rightIndex : null;
  const last = right ?? first;
  return {
    first, last, left, right,
    next: last + 1,
    previous: first === 0 ? -1 : Math.max(0, first - (wide ? 2 : 1)),
  };
}

// Measure position in characters (notes) or whole blocks (revision).
export function pageOffsets(lengths: number[]) {
  let offset = 0;
  return lengths.map(length => {
    const start = offset;
    offset += length;
    return start;
  });
}


export function pageAtOffset(offsets: number[], anchor: number) {
  const next = offsets.findIndex(offset => offset > anchor);
  return Math.max(0, (next < 0 ? offsets.length : next) - 1);
}

export type BookSpread = ReturnType<typeof bookSpread>;
