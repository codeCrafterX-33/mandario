// Full exam directories mix standalone drills and course checkpoints. Keep
// every other item in its original price/title slot, even on older APIs.
export function orderUnitBooklets<T extends { slug: string }>(rows: T[]): T[] {
  const booklets = rows.flatMap((item, index) => {
    const match = /^hsk-([1-6])-unit-([1-9]\d*)-checkpoint$/.exec(item.slug);
    return match ? [{ item, index, level: Number(match[1]), unit: Number(match[2]) }] : [];
  });
  if (booklets.length < 2) return rows;
  const sorted = [...booklets].sort((a, b) => a.level - b.level || a.unit - b.unit);
  const result = [...rows];
  booklets.forEach(({ index }, i) => { result[index] = sorted[i].item; });
  return result;
}
