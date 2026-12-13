type SkeletonVariant =
  | "lesson" | "list" | "cards" | "reader" | "dashboard"
  | "summary" | "line" | "practice" | "stamp" | "shelf" | "session";

type SkeletonProps = {
  variant: SkeletonVariant;
  label: string;
  className?: string;
  count?: number;
  tone?: "paper" | "dark";
  /** For a second shape belonging to a section that already announces loading. */
  decorative?: boolean;
};

/** A static placeholder for a pending region, never an overlay or a focus target. */
export function WebScreenSkeleton({
  variant, label, className = "", count = 3, tone = "paper", decorative = false,
}: SkeletonProps) {
  const dark = tone === "dark";
  const paper = dark ? "border-white/15 bg-white/10" : "border-[#e6ddcd] bg-[#fffcf5]";
  const ink = dark ? "bg-white/30" : "bg-[#ded3c2]";
  const faint = dark ? "bg-white/15" : "bg-[#ede6da]";
  const jade = dark ? "bg-white/25" : "bg-[#c8dad4]";
  const seal = dark ? "bg-white/20" : "bg-[#ead2c8]";
  const sheet = `min-w-0 rounded-2xl border p-4 sm:p-5 ${paper}`;
  const bar = (size: string, color = faint) => (
    <span className={`block rounded-full ${size} ${color}`} />
  );
  const row = (index: number) => (
    <span key={index} className="flex items-center gap-3 py-2.5">
      <span className={`size-10 shrink-0 rounded-xl ${index % 2 ? seal : jade}`} />
      <span className="grid min-w-0 flex-1 gap-2">
        {bar(index % 2 ? "h-3.5 w-1/2" : "h-3.5 w-2/3", ink)}
        {bar(index % 2 ? "h-2.5 w-3/4" : "h-2.5 w-5/6")}
      </span>
    </span>
  );
  const items = Array.from({ length: count }, (_, i) => i);
  const summary = (
    <span className={`${sheet} grid gap-3`}>
      {bar("h-2.5 w-24 max-w-full", jade)}
      {bar("h-6 w-3/5 max-w-sm", ink)}
      {bar("h-3 w-4/5 max-w-lg")}
    </span>
  );

  function shapes() {
    switch (variant) {
      case "line":
        return bar("my-1 h-3 w-2/3 max-w-52", ink);
      case "stamp":
        return <span className="grid justify-items-center">{bar("h-7 w-1/3", seal)}{bar("h-2 w-2/3", seal)}</span>;
      case "summary":
        return summary;
      case "session":
        return (
          <span className="grid gap-3">
            {bar("h-6 w-2/3", ink)}
            {bar("h-3 w-full")}
            {bar("h-3 w-4/5")}
            {bar("mt-3 h-11 w-3/4 max-w-60", jade)}
          </span>
        );
      case "shelf":
        return (
          <span className={`${sheet} grid justify-items-center gap-6 py-8 sm:py-12`}>
            {bar("h-5 w-1/3 max-w-52", ink)}
            <span className="flex h-60 w-full max-w-3xl items-end justify-center gap-1 overflow-hidden border-b-8 border-[#d7c4a9] sm:h-80 sm:gap-2">
              {[faint, jade, seal, ink, jade, ink, seal, jade, faint].map((color, index) =>
                index === 4 ? (
                  <span key={index} className={`grid h-full w-1/2 max-w-56 shrink-0 content-center justify-items-center gap-4 rounded-t-md border-l-8 border-[#b5cdc5] ${color}`}>
                    {bar("h-3 w-2/5", "bg-[#acc4bc]")}
                    {bar("h-6 w-2/3", "bg-[#acc4bc]")}
                  </span>
                ) : <span key={index} className={`h-5/6 w-[6%] rounded-t-md ${color}`} />
              )}
            </span>
            {bar("h-4 w-1/2 max-w-64", ink)}
            {bar("h-11 w-40 max-w-full", seal)}
          </span>
        );
      case "reader":
        return (
          <span className="mx-auto flex aspect-[3/4] w-full max-w-sm flex-col items-center justify-center gap-6 rounded-r-2xl border-l-8 border-[#c3d3ca] bg-[#dae5de]">
            {bar("h-3 w-1/3", "bg-[#b4cbc0]")}
            {bar("h-8 w-2/3", "bg-[#b4cbc0]")}
            {bar("h-4 w-1/2", "bg-[#c3d3ca]")}
          </span>
        );
      case "cards":
        return (
          <span className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => <span key={i} className={`block ${sheet}`}>{row(i)}{bar("mt-4 h-3 w-5/6")}{bar("mt-2 h-3 w-2/3")}</span>)}
          </span>
        );
      case "dashboard":
      case "list":
        return (
          <span className="grid gap-4">
            {variant === "dashboard" && summary}
            <span className={`block ${sheet}`}>{items.map(row)}</span>
          </span>
        );
      case "lesson":
      case "practice":
        return (
          <span className="grid gap-4">
            {variant === "lesson" && summary}
            <span className={`${sheet} grid gap-4`}>
              {bar("h-3 w-1/4 max-w-32", seal)}
              {bar("h-6 w-3/5 max-w-xs", ink)}
              {bar("h-3 w-5/6 max-w-xl")}
              <span>{items.map(row)}</span>
              {bar("h-10 w-32 max-w-full", jade)}
            </span>
          </span>
        );
    }
  }

  return (
    <span
      data-skeleton={variant}
      className={`pointer-events-none block min-w-0 select-none ${className}`}
      role={decorative ? undefined : "status"}
      aria-live={decorative ? undefined : "polite"}
      aria-atomic={decorative ? undefined : true}
      aria-hidden={decorative || undefined}
    >
      {!decorative && <span className="sr-only">{label}</span>}
      <span aria-hidden="true" className="block">{shapes()}</span>
    </span>
  );
}
