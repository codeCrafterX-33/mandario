import { XRAY_TRANSFORM, type XrayFrame } from "@/lib/character-xray";

/** The pad's live status and step controls provide the stroke directions in words. */
export function StrokeXrayLayer({ frame }: { frame: XrayFrame }) {
  const ink = frame.overview ? "var(--cl-jade)" : "var(--cl-seal)";
  const paper = "var(--cl-sheet)";
  const radius = frame.overview ? 10 : 12;
  return <svg viewBox="0 0 280 280" width="100%" height="100%" aria-hidden="true"
    style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    <g transform={XRAY_TRANSFORM}>
      <g fill="var(--cl-jade)" opacity={frame.overview ? 0.22 : 0.4}>
        {frame.outlines.map((d, i) => <path key={i} d={d} />)}
      </g>
      {frame.focus && <path fill={ink} d={frame.focus} />}
    </g>
    {frame.marks.map(mark => <g key={mark.number} fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={mark.path} stroke={frame.overview ? paper : ink} strokeWidth={4.5} />
      <path d={mark.path} stroke={frame.overview ? ink : paper} strokeWidth={2} />
    </g>)}
    {frame.marks.map(({ arrow, marker, start, number }) => <g key={number}>
      <path d={"M" + marker.x + " " + marker.y + " L" + start.x + " " + start.y} stroke={ink} strokeWidth={1.5} />
      <path d={arrow} fill={frame.overview ? ink : paper} stroke={frame.overview ? paper : ink} strokeWidth={1.25} strokeLinejoin="round" />
    </g>)}
    {frame.marks.map(({ marker, number }) => <g key={number}>
      <circle cx={marker.x} cy={marker.y} r={radius} fill={ink} stroke={paper} strokeWidth={1.5} />
      <text x={marker.x} y={marker.y + 4.5} textAnchor="middle" fontWeight="700" fontSize={13} fill={paper}>
        {number}
      </text>
    </g>)}
  </svg>;
}
