"use client";

type HskLevelArtProps = {
  level: number;
};

export function HskLevelArt({ level }: HskLevelArtProps) {
  return (
    <svg
      aria-hidden="true"
      className="h-full w-full"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 320 205"
    >
      <defs>
        <radialGradient id={`hsk-glow-${level}`} cx="72%" cy="42%" r="62%">
          <stop offset="0%" stopColor="#ff5a1f" stopOpacity="0.22" />
          <stop offset="55%" stopColor="#ff5a1f" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#141210" stopOpacity="0" />
        </radialGradient>
        <pattern
          height="24"
          id={`hsk-grid-${level}`}
          patternUnits="userSpaceOnUse"
          width="24"
        >
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="0.75"
          />
        </pattern>
      </defs>

      <rect fill="#141210" height="205" width="320" />
      <rect fill={`url(#hsk-grid-${level})`} height="205" width="320" />
      <rect fill={`url(#hsk-glow-${level})`} height="205" width="320" />

      {level === 1 ? (
        <g>
          {/* Level 1: Tones & Greetings (你好 + 4 Mandarin tone contours) */}
          <text
            fill="rgba(255,255,255,0.12)"
            fontFamily='"PingFang SC", "Noto Sans SC", sans-serif'
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            你好
          </text>
          {/* 4 tone pitch curves */}
          <g transform="translate(158, 114)">
            <line stroke="rgba(255,255,255,0.12)" strokeWidth="1" x1="0" x2="142" y1="26" y2="26" />
            <path d="M 4 8 L 30 8" stroke="#ff5a1f" strokeLinecap="round" strokeWidth="2.4" />
            <text fill="rgba(255,255,255,0.5)" fontFamily="monospace" fontSize="8" x="10" y="38">
              mā
            </text>

            <path d="M 40 22 L 66 6" stroke="rgba(255,255,255,0.75)" strokeLinecap="round" strokeWidth="2.4" />
            <text fill="rgba(255,255,255,0.5)" fontFamily="monospace" fontSize="8" x="46" y="38">
              má
            </text>

            <path
              d="M 76 14 Q 89 28 102 9"
              stroke="#ff5a1f"
              strokeLinecap="round"
              strokeWidth="2.4"
            />
            <text fill="rgba(255,255,255,0.5)" fontFamily="monospace" fontSize="8" x="82" y="38">
              mǎ
            </text>

            <path d="M 112 6 L 138 24" stroke="rgba(255,255,255,0.75)" strokeLinecap="round" strokeWidth="2.4" />
            <text fill="rgba(255,255,255,0.5)" fontFamily="monospace" fontSize="8" x="118" y="38">
              mà
            </text>
          </g>
        </g>
      ) : null}

      {level === 2 ? (
        <g>
          {/* Level 2: Daily Dialogue (对话 + acoustic conversation arcs) */}
          <text
            fill="rgba(255,255,255,0.12)"
            fontFamily='"PingFang SC", "Noto Sans SC", sans-serif'
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            对话
          </text>
          <g transform="translate(168, 52)">
            <circle cx="68" cy="54" r="22" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
            <circle cx="68" cy="54" r="38" stroke="#ff5a1f" strokeDasharray="4 4" strokeOpacity="0.65" strokeWidth="1.4" />
            <circle cx="68" cy="54" r="54" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
            <rect fill="#ff5a1f" height="14" rx="1.5" width="3" x="56" y="47" />
            <rect fill="#ffffff" height="24" rx="1.5" width="3" x="63" y="42" />
            <rect fill="#ff5a1f" height="18" rx="1.5" width="3" x="70" y="45" />
            <rect fill="#ffffff" height="12" rx="1.5" width="3" x="77" y="48" />
          </g>
          <text
            fill="rgba(255,255,255,0.48)"
            fontFamily="monospace"
            fontSize="8.5"
            textAnchor="end"
            x="302"
            y="156"
          >
            请问 · 谢谢 · 没关系
          </text>
        </g>
      ) : null}

      {level === 3 ? (
        <g>
          {/* Level 3: Grammar & Sentences (语法 + 把 / 被 / 了 syntax nodes) */}
          <text
            fill="rgba(255,255,255,0.12)"
            fontFamily='"PingFang SC", "Noto Sans SC", sans-serif'
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            语法
          </text>
          <g transform="translate(154, 118)">
            <path
              d="M 18 16 L 72 16 L 126 16"
              stroke="#ff5a1f"
              strokeOpacity="0.85"
              strokeWidth="1.8"
            />
            <circle cx="18" cy="16" fill="#1c1916" r="14" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
            <text fill="#ffffff" fontFamily='"PingFang SC", sans-serif' fontSize="11" fontWeight="700" textAnchor="middle" x="18" y="20">
              把
            </text>
            <circle cx="72" cy="16" fill="#ff5a1f" r="14" />
            <text fill="#0b0b0b" fontFamily='"PingFang SC", sans-serif' fontSize="11" fontWeight="900" textAnchor="middle" x="72" y="20">
              被
            </text>
            <circle cx="126" cy="16" fill="#1c1916" r="14" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
            <text fill="#ffffff" fontFamily='"PingFang SC", sans-serif' fontSize="11" fontWeight="700" textAnchor="middle" x="126" y="20">
              了
            </text>
          </g>
        </g>
      ) : null}

      {level === 4 ? (
        <g>
          {/* Level 4: Fluent Reading & Passages (阅读 + editorial passage columns) */}
          <text
            fill="rgba(255,255,255,0.12)"
            fontFamily='"PingFang SC", "Noto Sans SC", sans-serif'
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            阅读
          </text>
          <g transform="translate(166, 112)">
            <rect fill="rgba(255,255,255,0.06)" height="46" rx="4" stroke="rgba(255,255,255,0.14)" width="136" />
            <rect fill="#ff5a1f" height="3" rx="1.5" width="44" x="10" y="10" />
            <rect fill="rgba(255,255,255,0.38)" height="2.5" rx="1.2" width="112" x="10" y="19" />
            <rect fill="rgba(255,255,255,0.24)" height="2.5" rx="1.2" width="96" x="10" y="27" />
            <rect fill="rgba(255,255,255,0.24)" height="2.5" rx="1.2" width="84" x="10" y="35" />
          </g>
        </g>
      ) : null}

      {level === 5 ? (
        <g>
          {/* Level 5: Idioms & Essays (成语 + 2x2 chengyu seal grid 坚持不懈) */}
          <text
            fill="rgba(255,255,255,0.12)"
            fontFamily='"PingFang SC", "Noto Sans SC", sans-serif'
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            成语
          </text>
          <g transform="translate(218, 92)">
            <rect height="64" rx="6" stroke="#ff5a1f" strokeOpacity="0.8" strokeWidth="1.6" width="64" />
            <line stroke="rgba(255,255,255,0.14)" strokeWidth="1" x1="32" x2="32" y1="0" y2="64" />
            <line stroke="rgba(255,255,255,0.14)" strokeWidth="1" x1="0" x2="64" y1="32" y2="32" />
            <text fill="rgba(255,255,255,0.85)" fontFamily='"PingFang SC", sans-serif' fontSize="16" fontWeight="700" textAnchor="middle" x="16" y="22">
              坚
            </text>
            <text fill="rgba(255,255,255,0.85)" fontFamily='"PingFang SC", sans-serif' fontSize="16" fontWeight="700" textAnchor="middle" x="48" y="22">
              持
            </text>
            <text fill="#ff5a1f" fontFamily='"PingFang SC", sans-serif' fontSize="16" fontWeight="900" textAnchor="middle" x="16" y="54">
              不
            </text>
            <text fill="rgba(255,255,255,0.85)" fontFamily='"PingFang SC", sans-serif' fontSize="16" fontWeight="700" textAnchor="middle" x="48" y="54">
              懈
            </text>
          </g>
        </g>
      ) : null}

      {level === 6 ? (
        <g>
          {/* Level 6: Mastery & Fluency (精通 + 6 concentric proficiency rings) */}
          <text
            fill="rgba(255,255,255,0.12)"
            fontFamily='"PingFang SC", "Noto Sans SC", sans-serif'
            fontSize="66"
            fontWeight="900"
            textAnchor="end"
            x="304"
            y="102"
          >
            精通
          </text>
          <g transform="translate(238, 108)">
            <circle cx="0" cy="0" r="14" stroke="#ff5a1f" strokeWidth="1.8" />
            <circle cx="0" cy="0" r="24" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
            <circle cx="0" cy="0" r="34" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            <circle cx="0" cy="0" r="44" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
            <circle cx="0" cy="0" r="54" stroke="#ff5a1f" strokeDasharray="3 5" strokeOpacity="0.65" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="64" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <circle cx="0" cy="0" fill="#ff5a1f" r="4" />
          </g>
        </g>
      ) : null}
    </svg>
  );
}
