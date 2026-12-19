export function CourseMasteryStamp({ title }: { title: string }) {
  return (
    <span className="inline-flex max-w-full flex-col items-center rounded-lg border-4 border-double border-vermilion-700 px-3 py-1 text-center text-vermilion-700">
      <span className="font-serif text-xl leading-tight">{title}</span>
      <span className="text-xs font-bold uppercase tracking-wide">✓ Course mastered</span>
    </span>
  );
}
