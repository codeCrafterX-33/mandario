import React from "react";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Path,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

/**
 * Exact 1:1 react-native-svg port of components/hsk/HskLevelArt.tsx
 */
export function HskLevelArt({ level }: { level: number }) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 320 205"
      preserveAspectRatio="xMidYMid slice"
    >
      <Defs>
        <RadialGradient id={`hsk-glow-${level}`} cx="72%" cy="42%" r="62%">
          <Stop offset="0%" stopColor="#ff5a1f" stopOpacity="0.22" />
          <Stop offset="55%" stopColor="#ff5a1f" stopOpacity="0.05" />
          <Stop offset="100%" stopColor="#141210" stopOpacity="0" />
        </RadialGradient>
        <Pattern
          id={`hsk-grid-${level}`}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <Path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="0.75"
          />
        </Pattern>
      </Defs>

      <Rect fill="#141210" height="205" width="320" />
      <Rect fill={`url(#hsk-grid-${level})`} height="205" width="320" />
      <Rect fill={`url(#hsk-glow-${level})`} height="205" width="320" />

      {level === 1 ? (
        <G>
          <SvgText
            fill="rgba(255,255,255,0.12)"
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            你好
          </SvgText>
          <G transform="translate(158, 114)">
            <Line stroke="rgba(255,255,255,0.12)" strokeWidth="1" x1="0" x2="142" y1="26" y2="26" />
            <Path d="M 4 8 L 30 8" stroke="#ff5a1f" strokeLinecap="round" strokeWidth="2.4" />
            <SvgText fill="rgba(255,255,255,0.5)" fontSize="8" x="10" y="38">mā</SvgText>
            <Path d="M 40 22 L 66 6" stroke="rgba(255,255,255,0.75)" strokeLinecap="round" strokeWidth="2.4" />
            <SvgText fill="rgba(255,255,255,0.5)" fontSize="8" x="46" y="38">má</SvgText>
            <Path d="M 76 14 Q 89 28 102 9" stroke="#ff5a1f" strokeLinecap="round" strokeWidth="2.4" fill="none" />
            <SvgText fill="rgba(255,255,255,0.5)" fontSize="8" x="82" y="38">mǎ</SvgText>
            <Path d="M 112 6 L 138 24" stroke="rgba(255,255,255,0.75)" strokeLinecap="round" strokeWidth="2.4" />
            <SvgText fill="rgba(255,255,255,0.5)" fontSize="8" x="118" y="38">mà</SvgText>
          </G>
        </G>
      ) : null}

      {level === 2 ? (
        <G>
          <SvgText fill="rgba(255,255,255,0.12)" fontSize="66" fontWeight="900" textAnchor="end" x="304" y="102">
            对话
          </SvgText>
          <G transform="translate(168, 52)">
            <Circle cx="68" cy="54" r="22" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" fill="none" />
            <Circle cx="68" cy="54" r="38" stroke="#ff5a1f" strokeDasharray="4 4" strokeOpacity="0.65" strokeWidth="1.4" fill="none" />
            <Circle cx="68" cy="54" r="54" stroke="rgba(255,255,255,0.1)" strokeWidth="1" fill="none" />
            <Rect fill="#ff5a1f" height="14" rx="1.5" width="3" x="56" y="47" />
            <Rect fill="#ffffff" height="24" rx="1.5" width="3" x="63" y="42" />
            <Rect fill="#ff5a1f" height="18" rx="1.5" width="3" x="70" y="45" />
            <Rect fill="#ffffff" height="12" rx="1.5" width="3" x="77" y="48" />
          </G>
        </G>
      ) : null}

      {level === 3 ? (
        <G>
          <SvgText fill="rgba(255,255,255,0.12)" fontSize="66" fontWeight="900" textAnchor="end" x="304" y="102">
            语法
          </SvgText>
          <G transform="translate(154, 118)">
            <Path d="M 18 16 L 72 16 L 126 16" stroke="#ff5a1f" strokeOpacity="0.85" strokeWidth="1.8" />
            <Circle cx="18" cy="16" fill="#1c1916" r="14" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
            <SvgText fill="#ffffff" fontSize="11" fontWeight="700" textAnchor="middle" x="18" y="20">把</SvgText>
            <Circle cx="72" cy="16" fill="#ff5a1f" r="14" />
            <SvgText fill="#0b0b0b" fontSize="11" fontWeight="900" textAnchor="middle" x="72" y="20">被</SvgText>
            <Circle cx="126" cy="16" fill="#1c1916" r="14" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
            <SvgText fill="#ffffff" fontSize="11" fontWeight="700" textAnchor="middle" x="126" y="20">了</SvgText>
          </G>
        </G>
      ) : null}

      {level === 4 ? (
        <G>
          <SvgText fill="rgba(255,255,255,0.12)" fontSize="66" fontWeight="900" textAnchor="end" x="304" y="102">
            阅读
          </SvgText>
          <G transform="translate(166, 112)">
            <Rect fill="rgba(255,255,255,0.06)" height="46" rx="4" stroke="rgba(255,255,255,0.14)" width="136" />
            <Rect fill="#ff5a1f" height="3" rx="1.5" width="44" x="10" y="10" />
            <Rect fill="rgba(255,255,255,0.38)" height="2.5" rx="1.2" width="112" x="10" y="19" />
            <Rect fill="rgba(255,255,255,0.24)" height="2.5" rx="1.2" width="96" x="10" y="27" />
            <Rect fill="rgba(255,255,255,0.24)" height="2.5" rx="1.2" width="84" x="10" y="35" />
          </G>
        </G>
      ) : null}

      {level === 5 ? (
        <G>
          <SvgText fill="rgba(255,255,255,0.12)" fontSize="66" fontWeight="900" textAnchor="end" x="304" y="102">
            成语
          </SvgText>
          <G transform="translate(218, 92)">
            <Rect height="64" rx="6" stroke="#ff5a1f" strokeOpacity="0.8" strokeWidth="1.6" width="64" fill="none" />
            <Line stroke="rgba(255,255,255,0.14)" strokeWidth="1" x1="32" x2="32" y1="0" y2="64" />
            <Line stroke="rgba(255,255,255,0.14)" strokeWidth="1" x1="0" x2="64" y1="32" y2="32" />
            <SvgText fill="rgba(255,255,255,0.85)" fontSize="16" fontWeight="700" textAnchor="middle" x="16" y="22">坚</SvgText>
            <SvgText fill="rgba(255,255,255,0.85)" fontSize="16" fontWeight="700" textAnchor="middle" x="48" y="22">持</SvgText>
            <SvgText fill="#ff5a1f" fontSize="16" fontWeight="900" textAnchor="middle" x="16" y="54">不</SvgText>
            <SvgText fill="rgba(255,255,255,0.85)" fontSize="16" fontWeight="700" textAnchor="middle" x="48" y="54">懈</SvgText>
          </G>
        </G>
      ) : null}

      {level === 6 ? (
        <G>
          <SvgText fill="rgba(255,255,255,0.12)" fontSize="66" fontWeight="900" textAnchor="end" x="304" y="102">
            精通
          </SvgText>
          <G transform="translate(238, 108)">
            <Circle cx="0" cy="0" r="14" stroke="#ff5a1f" strokeWidth="1.8" fill="none" />
            <Circle cx="0" cy="0" r="24" stroke="rgba(255,255,255,0.28)" strokeWidth="1" fill="none" />
            <Circle cx="0" cy="0" r="34" stroke="rgba(255,255,255,0.2)" strokeWidth="1" fill="none" />
            <Circle cx="0" cy="0" r="44" stroke="rgba(255,255,255,0.14)" strokeWidth="1" fill="none" />
            <Circle cx="0" cy="0" r="54" stroke="#ff5a1f" strokeDasharray="3 5" strokeOpacity="0.65" strokeWidth="1.2" fill="none" />
            <Circle cx="0" cy="0" r="64" stroke="rgba(255,255,255,0.08)" strokeWidth="1" fill="none" />
            <Circle cx="0" cy="0" fill="#ff5a1f" r="4" />
          </G>
        </G>
      ) : null}
    </Svg>
  );
}
