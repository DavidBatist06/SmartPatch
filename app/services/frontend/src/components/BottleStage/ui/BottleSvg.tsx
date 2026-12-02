import { SITE_NAME } from '../../../defaults/site';

interface BottleSvgProps {
  temp: number;
  days: number;
  color: string;
  core: string;
  label: string;
  daysSuffix: string;
}

/** Garrafa SmartCarry em SVG. Aparece enquanto o modelo 3D não carrega, ou quando o WebGL falha. */
export function BottleSvg({ temp, days, color, core, label, daysSuffix }: BottleSvgProps) {
  return (
    <svg viewBox="90 60 290 420" role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="glow" x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="5" result="a" />
          <feGaussianBlur stdDeviation="11" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="a" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="body" x1="0" x2="1">
          <stop offset="0" stopColor="#cfc9be" />
          <stop offset=".16" stopColor="#e6e2d9" />
          <stop offset=".34" stopColor="#fbfaf6" />
          <stop offset=".44" stopColor="#ffffff" />
          <stop offset=".62" stopColor="#ece8df" />
          <stop offset=".86" stopColor="#d6d1c6" />
          <stop offset="1" stopColor="#c4beb2" />
        </linearGradient>
        <linearGradient id="cap" x1="0" x2="1">
          <stop offset="0" stopColor="#09171d" />
          <stop offset=".2" stopColor="#163846" />
          <stop offset=".34" stopColor="#2b5666" />
          <stop offset=".5" stopColor="#14313d" />
          <stop offset=".8" stopColor="#0a1b22" />
          <stop offset="1" stopColor="#12282f" />
        </linearGradient>
        <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b4c58" />
          <stop offset=".5" stopColor="#102a34" />
          <stop offset="1" stopColor="#0a1a21" />
        </linearGradient>
        <radialGradient id="oled" cx=".45" cy=".38" r=".6">
          <stop offset="0" stopColor="#1a2f3a" />
          <stop offset=".45" stopColor="#0f1f29" />
          <stop offset="1" stopColor="#060d12" />
        </radialGradient>
        <linearGradient id="gloss" x1="0" y1="0" x2=".7" y2=".7">
          <stop offset="0" stopColor="#fff" stopOpacity=".25" />
          <stop offset=".4" stopColor="#fff" stopOpacity=".05" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <pattern id="knurl" width="7" height="40" patternUnits="userSpaceOnUse">
          <rect width="3" height="40" fill="#1b262c" />
        </pattern>
      </defs>
      {/* Corpo branco e base escura. */}
      <path d="M132 204V418A98 44 0 0 0 328 418V204Z" fill="url(#body)" />
      <path d="M132 372V418A98 44 0 0 0 328 418V372A98 44 0 0 1 132 372Z" fill="url(#cap)" />
      <path d="M132 342A98 44 0 0 0 328 342" fill="none" stroke="rgba(20,51,61,.16)" strokeWidth="1.4" />
      <rect x="135" y="224" width="5" height="102" rx="2" fill="#0f6e7a" />
      {/* Rótulo. */}
      <rect x="224" y="246" width="12" height="12" rx="3.5" fill="none" stroke="#0d5b66" strokeWidth="1.8" />
      <circle cx="230" cy="252" r="2.2" fill="#10b981" />
      <text
        x="230"
        y="279"
        textAnchor="middle"
        fill="#14333d"
        fontSize="17"
        fontWeight="700"
        fontFamily="'Space Grotesk',Inter,sans-serif"
      >
        {SITE_NAME}
      </text>
      <text
        x="230"
        y="292"
        textAnchor="middle"
        fill="#0d5b66"
        fontSize="5.6"
        fontWeight="600"
        letterSpacing="1.1"
        fontFamily="Inter,sans-serif"
      >
        DRY PCM THERMAL · NO ICE
      </text>
      {/* Gaveta do açúcar, botão Quick-Release e compartimento das tiras. */}
      <rect x="268" y="347" width="44" height="23" rx="3" fill="#0b1f27" />
      <rect x="271" y="350" width="38" height="17" rx="2" fill="#f26b5b" />
      <rect x="282" y="357" width="16" height="3" rx="1.5" fill="#fff" opacity=".7" />
      <rect x="216" y="374" width="22" height="7" rx="3.5" fill="#f26b5b" />
      <rect x="166" y="384" width="34" height="30" rx="2" fill="#e8edf1" />
      <circle cx="183" cy="399" r="5" fill="#2dd4bf" />
      {/* Tampa: aro serrilhado e ecrã com o anel luminoso. */}
      <path d="M132 142V196A98 44 0 0 0 328 196V142Z" fill="url(#cap)" />
      <path d="M134 164V196A96 43 0 0 0 326 196V164A96 43 0 0 1 134 164Z" fill="url(#knurl)" opacity=".85" />
      <path d="M132 196A98 44 0 0 0 328 196L328 204A98 44 0 0 1 132 204Z" fill="#c9d2da" />
      <ellipse cx="230" cy="142" rx="98" ry="48" fill="url(#rim)" stroke="#2a4a57" strokeWidth="1.2" />
      <ellipse
        className="led-outer"
        cx="230"
        cy="141"
        rx="87"
        ry="42"
        fill="none"
        stroke={color}
        strokeWidth="8"
        filter="url(#glow)"
      />
      <ellipse className="led-core" cx="230" cy="141" rx="87" ry="42" fill="none" stroke={core} strokeWidth="3.5" />
      <ellipse cx="230" cy="140" rx="79" ry="37.5" fill="url(#oled)" stroke="#0f172a" strokeWidth="2" />
      <ellipse cx="222" cy="133" rx="68" ry="29" fill="url(#gloss)" />
      <g transform="translate(230 138)" fontFamily="'Space Grotesk',Inter,sans-serif" fontWeight="700">
        <text x="-2" y="-2" textAnchor="end" fill="#fff" fontSize="31">
          {temp}
        </text>
        <text x="3" y="-14" fill="#e2e8f0" fontSize="11" fontFamily="Inter,sans-serif">
          °C
        </text>
        <text x="0" y="19" textAnchor="middle" fill="#e2e8f0" fontSize="14">
          {days}/28{daysSuffix}
        </text>
      </g>
    </svg>
  );
}
