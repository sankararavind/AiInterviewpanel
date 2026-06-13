/**
 * Maya — animated SVG interviewer face.
 * The `phase` class drives CSS animations: mouth talks while "speaking",
 * head nods while "listening", eyes look up while "thinking", and she
 * blinks/breathes in every phase.
 */
export function AvatarFace({ phase }: { phase: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={`avatar-face ${phase}`}
      role="img"
      aria-label="Maya, your AI interviewer"
    >
      <g className="av-head">
        {/* neck */}
        <rect x="88" y="128" width="24" height="26" rx="9" fill="#e0a87e" />
        {/* blazer */}
        <path
          d="M34 200 Q40 156 76 147 L100 162 L124 147 Q160 156 166 200 Z"
          fill="#46606a"
        />
        {/* blouse */}
        <path d="M86 150 L100 164 L114 150 L114 178 L86 178 Z" fill="#f6f1e8" />
        {/* lapels */}
        <path d="M76 147 L100 162 L88 176 L74 156 Z" fill="#3a525b" />
        <path d="M124 147 L100 162 L112 176 L126 156 Z" fill="#3a525b" />

        {/* face */}
        <ellipse cx="100" cy="95" rx="42" ry="48" fill="#eeb88e" />
        {/* ears + earrings */}
        <circle cx="57" cy="100" r="7" fill="#eeb88e" />
        <circle cx="143" cy="100" r="7" fill="#eeb88e" />
        <circle cx="57" cy="109" r="2.5" fill="#c9a227" />
        <circle cx="143" cy="109" r="2.5" fill="#c9a227" />

        {/* hair — bob with fringe (drawn over the face edges) */}
        <path
          d="M55 150 C 40 102 48 46 100 42 C 152 46 160 102 145 150
             L 131 150 C 138 114 137 92 128 79 C 117 63 83 63 72 79
             C 63 92 62 114 69 150 Z"
          fill="#3d2b23"
        />

        {/* eyebrows */}
        <g className="av-brows">
          <path
            d="M74 83 Q84 78 93 83"
            stroke="#4a3325"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M107 83 Q116 78 126 83"
            stroke="#4a3325"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </g>

        {/* eyes */}
        <g className="av-eyes">
          <ellipse cx="84" cy="94" rx="7" ry="5.5" fill="#ffffff" />
          <ellipse cx="116" cy="94" rx="7" ry="5.5" fill="#ffffff" />
          <g className="av-iris">
            <circle cx="84" cy="94.5" r="3.6" fill="#5b4232" />
            <circle cx="116" cy="94.5" r="3.6" fill="#5b4232" />
            <circle cx="84" cy="94.5" r="1.6" fill="#241a13" />
            <circle cx="116" cy="94.5" r="1.6" fill="#241a13" />
            <circle cx="85.3" cy="93.2" r="0.9" fill="#ffffff" />
            <circle cx="117.3" cy="93.2" r="0.9" fill="#ffffff" />
          </g>
          {/* eyelids (blink) */}
          <g className="av-lids">
            <ellipse cx="84" cy="94" rx="7.4" ry="5.9" fill="#eeb88e" />
            <ellipse cx="116" cy="94" rx="7.4" ry="5.9" fill="#eeb88e" />
          </g>
        </g>

        {/* nose */}
        <path
          d="M100 98 Q97 106 101 109"
          stroke="#d99a6e"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* blush */}
        <ellipse cx="75" cy="110" rx="5.5" ry="3" fill="#e89a78" opacity="0.45" />
        <ellipse cx="125" cy="110" rx="5.5" ry="3" fill="#e89a78" opacity="0.45" />

        {/* mouth — smile when quiet, animated open mouth while talking */}
        <g className="av-mouth">
          <path
            className="av-smile"
            d="M88 121 Q100 130 112 121"
            stroke="#b35d4d"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <g className="av-talk">
            <ellipse cx="100" cy="123" rx="8.5" ry="6.5" fill="#7e352b" />
            <ellipse cx="100" cy="126.5" rx="5" ry="2.6" fill="#c96a5a" />
            <rect x="93.5" y="118.5" width="13" height="2.6" rx="1.3" fill="#ffffff" />
          </g>
        </g>
      </g>
    </svg>
  );
}
