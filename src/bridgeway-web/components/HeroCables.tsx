/**
 * Suspension-bridge cables drawn across the bottom of a hero, with points of
 * light travelling along them. Decorative only. CSS draws the cables in on
 * load and hides the moving lights for people who prefer reduced motion.
 */
const cables = [
  "M-40 238 C 180 120, 330 104, 520 168 S 860 256, 1060 150 S 1360 70, 1480 132",
  "M-40 258 C 200 150, 360 138, 540 190 S 880 270, 1080 176 S 1370 104, 1480 160",
  "M-40 276 C 220 186, 380 172, 560 212 S 900 282, 1100 204 S 1380 140, 1480 186",
];

export default function HeroCables() {
  return (
    <svg className="mm-cables" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="mm-cable-fade" x1="0" x2="1">
          <stop offset="0" stopColor="#FDFDFE" stopOpacity="0" />
          <stop offset=".18" stopColor="#FDFDFE" stopOpacity=".55" />
          <stop offset=".82" stopColor="#D9CCBA" stopOpacity=".5" />
          <stop offset="1" stopColor="#D9CCBA" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="mm-cable-light">
          <stop offset="0" stopColor="#FDFDFE" />
          <stop offset=".45" stopColor="#D9CCBA" stopOpacity=".85" />
          <stop offset="1" stopColor="#D9CCBA" stopOpacity="0" />
        </radialGradient>
      </defs>
      {cables.map((d, i) => <path key={d} id={`mm-cable-${i}`} className="mm-cable" d={d} pathLength={1} style={{ animationDelay: `${600 + i * 180}ms` }} />)}
      {cables.map((_, i) => (
        <circle key={i} className="mm-cable-light" r={i === 1 ? 5 : 3.5} fill="url(#mm-cable-light)">
          <animateMotion dur={`${11 + i * 3.5}s`} begin={`${1.6 + i * 1.3}s`} repeatCount="indefinite" rotate="auto">
            <mpath href={`#mm-cable-${i}`} />
          </animateMotion>
        </circle>
      ))}
    </svg>
  );
}
