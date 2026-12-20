import { useId } from 'react'
import type { Product } from './model'

// Ilustraciones vectoriales de la tienda. Cada lote conserva su color por ID.
const palettes = [
  ['#fae8dc', '#e87752', '#782d2a', '#fff1cd'],
  ['#e1ebe2', '#276154', '#0c3938', '#d3edc8'],
  ['#f8efd9', '#e9ac46', '#77391b', '#fff1c5'],
  ['#e3e9f5', '#536ea6', '#24395d', '#f2e5dc'],
  ['#f6e6e9', '#b44a65', '#632643', '#f9daaa'],
  ['#ede7f7', '#8973ae', '#442e64', '#f7eacd'],
]
export function Bag({ product }: { product: Product }) {
  const [bg, body, shadow, light] = palettes[(product.id - 1) % palettes.length]
  const id = useId()
  return (
    <div className="art" style={{ background: bg }} aria-hidden="true">
      <svg viewBox="0 0 300 190">
        <defs>
          <linearGradient id={id} x1="0" x2="1" y1=".4" y2=".45">
            <stop stopColor="#fff" stopOpacity=".22" />
            <stop offset=".18" stopColor="#fff" stopOpacity=".02" />
            <stop offset=".65" stopColor="#000" stopOpacity="0" />
            <stop offset=".96" stopColor="#000" stopOpacity=".16" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <filter id={id + 'blur'} x="-50%" y="-100%" width="200%" height="300%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <ellipse
          cx="160"
          cy="170"
          rx="62"
          ry="6"
          fill={shadow}
          opacity=".34"
          filter={'url(#' + id + 'blur)'}
        />
        <path d="M102 19 L192 19 196 42 206 158 200 168 105 168 99 155 104 42Z" fill={shadow} />
        <path d="M102 19 H192 L190 42 195 162 Q148 168 98 162 L105 42Z" fill={body} />
        <path d="M103 26H191M104 34H191M104 37H191" stroke={shadow} opacity=".45" />
        <path d="M100 126 Q139 96 161 125 T194 126 V160 Q146 166 99 161Z" fill={light} opacity=".65" />
        <path d="M100 134 Q116 151 152 125 T194 128 L195 162 Q147 167 98 162Z" fill={shadow} />
        {Array.from({ length: 9 }, (_, k) => (
          <path
            key={k}
            d={'M101 ' + (135 + k * 3) + 'q19 16 51 -7t40 -1'}
            stroke={body}
            fill="none"
            opacity=".8"
            strokeWidth=".8"
          />
        ))}
        <rect x="113" y="49" width="67" height="63" rx="1" fill="#fff5dc" />
        <g fill={shadow} textAnchor="middle">
          <text x="146.5" y="70" fontSize="16" fontWeight="900" letterSpacing="-1.1">
            bruma.
          </text>
          <path d="M132 88L144 76L150 82L155 79L163 88Z" fill={body} />
          <circle cx="154" cy="75" r="3" fill={body} />
          <text x="146.5" y="99" fontSize="5.5" letterSpacing="1" fontWeight="800">
            {product.name.split(' ')[0].slice(0, 10).toUpperCase()}
          </text>
          <text x="146.5" y="106" fontSize="3.5" letterSpacing="1">
            COLOMBIA
          </text>
        </g>
        <path d="M102 19 H192 L190 42 195 162 Q148 168 98 162 L105 42Z" fill={'url(#' + id + ')'} />
      </svg>
    </div>
  )
}
function Branch({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0 0Q14 -140 173 -255" fill="none" stroke="#183f35" strokeWidth="6" />
      {Array.from({ length: 6 }, (_, k) => (
        <g
          key={k}
          transform={'translate(' + (6 + k * k * 5) + ' ' + (-27 - k * 40) + ') rotate(' + k * 6 + ')'}
        >
          {[-1, 1].map((side) => (
            <g key={side} transform={'scale(' + side + ' 1) rotate(' + (side === 1 ? 12 : -3) + ')'}>
              <path d="M0 0Q-15 -81 -114 -78Q-91 5 0 0" fill={k % 2 ? '#0f4339' : '#22614c'} />
              <path
                d="M0 0Q-52 -42 -104 -72M-33 -25l-5 -26m-10 16l-23 1m3 -14l-3 -15"
                fill="none"
                stroke="#73a075"
                strokeWidth="1.8"
              />
            </g>
          ))}
          {[0, 1, 2].map((n) => (
            <circle
              key={n}
              cx={n * 13 - 12}
              cy={n === 1 ? 2 : -12}
              r="10"
              fill={n === 1 ? '#f69a59' : '#e75f3f'}
              stroke="#183f35"
              strokeWidth="2"
            />
          ))}
        </g>
      ))}
    </g>
  )
}
export function Valley() {
  return (
    <svg className="valley" viewBox="0 0 600 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="600" height="450" fill="#f1d1a0" />
      <circle cx="365" cy="150" r="92" fill="#f6804e" />
      <path
        d="M0 119 Q100 111 205 130T435 127Q500 116 600 126 M185 160Q300 155 373 161T600 155"
        fill="none"
        stroke="#ffe8bc"
        strokeWidth="7"
        opacity=".6"
      />
      <path
        d="M0 206L92 158L165 175L219 143L262 177L326 155L400 189L474 122L532 158L600 134V450H0"
        fill="#c58857"
      />
      <path d="M0 170Q90 97 260 243Q342 300 430 206L533 158L600 199V450H0" fill="#87915b" />
      <path d="M0 201Q76 144 270 259Q363 327 449 233T600 184V450H0" fill="#547752" />
      <path d="M0 302Q94 180 273 270Q330 292 372 280Q476 191 600 260V450H0" fill="#2a614a" />
      <path d="M0 343Q161 234 337 321Q474 360 600 259V450H0" fill="#154739" />
      {Array.from({ length: 14 }, (_, k) => (
        <path
          key={k}
          d={'M' + (25 + k * 26) + ' 460Q' + (80 + k * 21) + ' 320 310 312'}
          fill="none"
          stroke="#88a076"
          opacity=".65"
          strokeWidth="2"
        />
      ))}
      <g fill="none" stroke="#183f35" strokeWidth="3" strokeLinecap="round">
        <path d="M200 82q12 0 19 10q6 -12 17 -14M249 62q8 0 14 7q4 -8 12 -9M250 98q8 0 13 6q4 -7 13 -9" />
      </g>
      <Branch transform="translate(98 495) rotate(-42) scale(1.17)" />
      <Branch transform="translate(486 480) rotate(6) scale(.92)" />
    </svg>
  )
}
