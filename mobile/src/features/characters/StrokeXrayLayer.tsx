import React from "react";
import { Circle, G, Path, Text as SvgText } from "react-native-svg";
import { PAPER_THEME } from "@/theme/tokens";
import { XRAY_TRANSFORM, type XrayFrame } from "../../../../lib/character-xray";

const paper = PAPER_THEME.bg;

export function StrokeXrayLayer({ frame }: { frame: XrayFrame }) {
  const jade = PAPER_THEME.jade[700];
  const ink = frame.overview ? jade : PAPER_THEME.vermilion[700];
  const radius = frame.overview ? 10 : 12;
  return <G>
    <G transform={XRAY_TRANSFORM}>
      <G fill={jade} opacity={frame.overview ? 0.22 : 0.4}>
        {frame.outlines.map((d, i) => <Path key={i} d={d} />)}
      </G>
      {frame.focus && <Path fill={ink} d={frame.focus} />}
    </G>
    {frame.marks.map(mark => <G key={mark.number} fill="none" strokeLinejoin="round" strokeLinecap="round">
      <Path d={mark.path} stroke={frame.overview ? paper : ink} strokeWidth={4.5} />
      <Path d={mark.path} stroke={frame.overview ? ink : paper} strokeWidth={2} />
    </G>)}
    {frame.marks.map(({ arrow, marker, start, number }) => <G key={number}>
      <Path d={"M" + marker.x + " " + marker.y + " L" + start.x + " " + start.y} stroke={ink} strokeWidth={1.5} />
      <Path d={arrow} fill={frame.overview ? ink : paper} stroke={frame.overview ? paper : ink} strokeWidth={1.25} strokeLinejoin="round" />
    </G>)}
    {frame.marks.map(({ marker, number }) => <G key={number}>
      <Circle cx={marker.x} cy={marker.y} r={radius} fill={ink} stroke={paper} strokeWidth={1.5} />
      <SvgText x={marker.x} y={marker.y + 4.5} textAnchor="middle" fontWeight="700" fontSize={13} fill={paper}>
        {number}
      </SvgText>
    </G>)}
  </G>;
}
