/**
 * Hand-built SVG illustrations for each truck-art motif.
 * Drawn on a 200×200 canvas centred at the origin.
 */
const P = (len, w) => `M0 0C${w} ${-len * 0.25} ${w * 0.9} ${-len * 0.75} 0 ${-len}C${-w * 0.9} ${-len * 0.75} ${-w} ${-len * 0.25} 0 0Z`
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, (360 / n) * i))

function Gul() {
  return (
    <g>
      {ring(12, (i, a) => (
        <g key={i} transform={`rotate(${a})`}>
          <path d={P(82, 22)} fill={i % 2 ? '#ff2e88' : '#ff8a1f'} stroke="#fff2b0" strokeWidth="1.2" />
          <path d={P(44, 10)} transform="translate(0 -18)" fill={i % 2 ? '#ffd31a' : '#2f5bff'} />
          <circle cy="-70" r="3" fill="#fff" />
        </g>
      ))}
      {ring(8, (i, a) => (
        <path key={i} d={P(42, 15)} transform={`rotate(${a + 22.5})`} fill={i % 2 ? '#18d6c8' : '#1fd17a'} stroke="#fff" strokeWidth=".8" />
      ))}
      <circle r="15" fill="#ffd31a" />
      <circle r="7" fill="#ff2e88" />
    </g>
  )
}

function Mor() {
  return (
    <g transform="translate(0 30)">
      {ring(11, (i) => {
        const a = -100 + i * 20
        return (
          <g key={i} transform={`rotate(${a})`}>
            <path d={P(108, 16)} fill="#0e9f6e" stroke="#18d6c8" strokeWidth="1" />
            <ellipse cy="-88" rx="13" ry="16" fill="#ffd31a" />
            <ellipse cy="-88" rx="9.5" ry="12" fill="#18d6c8" />
            <ellipse cy="-88" rx="6" ry="8" fill="#2f5bff" />
            <ellipse cy="-89" rx="2.6" ry="3.6" fill="#0a0a2a" />
          </g>
        )
      })}
      {/* body */}
      <path d="M0 -38 C14 -38 18 -14 14 6 C10 26 -10 26 -14 6 C-18 -14 -14 -38 0 -38Z" fill="#2f5bff" stroke="#18d6c8" strokeWidth="1.5" />
      <path d="M0 -38 C6 -52 4 -66 -2 -70 C-8 -66 -6 -52 0 -38Z" fill="#2f5bff" />
      <circle cx="-1" cy="-62" r="2" fill="#fff" />
      <path d="M-2 -71 l-3 -9 M0 -71 l0 -10 M2 -71 l3 -9" stroke="#ffd31a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M-4 -58 l-9 3 l9 1Z" fill="#ff8a1f" />
    </g>
  )
}

function Chamak() {
  const tiles = []
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 6 + r * 6; i++) {
      const a = (i / (6 + r * 6)) * Math.PI * 2 + r * 0.3
      const d = 22 + r * 21
      tiles.push(
        <path
          key={`${r}-${i}`}
          d="M0 -9 L6 0 L0 9 L-6 0Z"
          transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) rotate(${(a * 180) / Math.PI + 90})`}
          fill={['#ffd31a', '#ff2e88', '#18d6c8', '#fff3c4', '#ff8a1f'][(i + r) % 5]}
          stroke="#fff"
          strokeOpacity=".7"
          strokeWidth=".6"
        />,
      )
    }
  return (
    <g>
      <circle r="96" fill="none" stroke="#ffd31a" strokeWidth="2" strokeDasharray="8 5" />
      {tiles}
      <path d="M0 -18 L5 -5 L18 0 L5 5 L0 18 L-5 5 L-18 0 L-5 -5Z" fill="#fff8d6" />
      <circle r="4" fill="#ff2e88" />
    </g>
  )
}

function Kanwal() {
  return (
    <g transform="translate(0 30)">
      <path d="M-95 40 Q0 70 95 40" stroke="#18d6c8" strokeWidth="2" fill="none" />
      <path d="M-80 52 Q0 78 80 52" stroke="#2f5bff" strokeWidth="2" fill="none" />
      {[-70, -45, -22, 0, 22, 45, 70].map((a, i) => (
        <path
          key={a}
          d={`M0 30 C${-26} 0 ${-20} -50 0 -${80 - Math.abs(a) * 0.4} C20 -50 26 0 0 30Z`}
          transform={`rotate(${a} 0 30)`}
          fill={['#ff8a1f', '#ff6fb5', '#ff2e88', '#ffd31a', '#ff2e88', '#ff6fb5', '#ff8a1f'][i]}
          stroke="#fff2b0"
          strokeWidth="1.2"
        />
      ))}
      <ellipse cy="22" rx="30" ry="9" fill="#1fd17a" />
      {ring(9, (i) => (
        <circle key={i} cx={-24 + i * 6} cy={18 - Math.sin((i / 8) * Math.PI) * 6} r="2" fill="#ffd31a" />
      ))}
    </g>
  )
}

function Zanjeer() {
  const chain = (x, len, color) =>
    Array.from({ length: len }, (_, i) => (
      <ellipse key={i} cx={x} cy={-70 + i * 14} rx={i % 2 ? 2.5 : 5} ry="8" fill="none" stroke={color} strokeWidth="2.2" />
    ))
  return (
    <g>
      <rect x="-96" y="-92" width="192" height="16" rx="4" fill="#2f5bff" />
      {ring(12, (i) => (
        <circle key={i} cx={-88 + i * 16} cy="-84" r="3.5" fill={i % 2 ? '#ffd31a' : '#ff2e88'} />
      ))}
      {[-72, -48, -24, 0, 24, 48, 72].map((x, k) => {
        const len = 6 + (3 - Math.abs(k - 3))
        const y = -70 + len * 14
        return (
          <g key={x}>
            {chain(x, len, '#ffd31a')}
            <path d={`M${x - 10} ${y + 2} Q${x} ${y - 16} ${x + 10} ${y + 2}Z`} fill={['#ff2e88', '#18d6c8', '#ff8a1f', '#ffd31a'][k % 4]} />
            <circle cx={x} cy={y + 4} r="2.5" fill="#fff" />
          </g>
        )
      })}
    </g>
  )
}

function Shairi() {
  return (
    <g>
      <path d="M-88 -60 Q-88 -92 -56 -92 H56 Q88 -92 88 -60 V60 Q88 92 56 92 H-56 Q-88 92 -88 60Z" fill="none" stroke="#1fd17a" strokeWidth="2" />
      <path d="M-80 -56 Q-80 -84 -52 -84 H52 Q80 -84 80 -56 V56 Q80 84 52 84 H-52 Q-80 84 -80 56Z" fill="none" stroke="#ffd31a" strokeOpacity=".6" strokeWidth="1" />
      {[-1, 1].map((s) =>
        [-1, 1].map((t) => (
          <g key={`${s}${t}`} transform={`translate(${s * 66} ${t * 70})`}>
            {ring(6, (i, a) => (
              <path key={i} d={P(14, 5)} transform={`rotate(${a})`} fill={i % 2 ? '#ff2e88' : '#ffd31a'} />
            ))}
            <circle r="3" fill="#18d6c8" />
          </g>
        )),
      )}
      <text
        y="10"
        textAnchor="middle"
        fontFamily="'Noto Nastaliq Urdu', serif"
        fontSize="30"
        fill="#fff3c4"
        direction="rtl"
      >
        دیکھ مگر پیار سے
      </text>
      <path d="M-50 40 Q0 28 50 40" stroke="#ff2e88" strokeWidth="2" fill="none" />
      <circle cy="50" r="3" fill="#ffd31a" />
    </g>
  )
}

const ART = { gul: Gul, mor: Mor, chamak: Chamak, kanwal: Kanwal, zanjeer: Zanjeer, shairi: Shairi }

export default function MotifArt({ id, className = '' }) {
  const Art = ART[id] ?? Gul
  return (
    <svg viewBox="-100 -100 200 200" className={className} role="img" aria-label={`${id} motif illustration`}>
      <Art />
    </svg>
  )
}
