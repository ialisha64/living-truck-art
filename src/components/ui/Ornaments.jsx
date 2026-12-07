import { useId } from 'react'

const PALETTE = ['#ff2e88', '#ffd31a', '#18d6c8', '#2f5bff', '#1fd17a', '#ff8a1f']

/** Small truck-art flower mark used as the logo. */
export function FlowerMark({ size = 36, className = '', spin = false }) {
  const petal = 'M0 0C7 -6 7 -18 0 -26C-7 -18 -7 -6 0 0Z'
  return (
    <svg width={size} height={size} viewBox="-32 -32 64 64" className={className} aria-hidden="true">
      <g className={spin ? 'origin-center animate-spin-slow [transform-box:fill-box]' : ''}>
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={petal} fill={i % 2 ? '#ff2e88' : '#ff8a1f'} transform={`rotate(${i * 45})`} />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={petal} fill={i % 2 ? '#18d6c8' : '#ffd31a'} transform={`rotate(${i * 45 + 22.5}) scale(.6)`} />
        ))}
      </g>
      <circle r="6.5" fill="#ffd31a" />
      <circle r="3" fill="#2f5bff" />
    </svg>
  )
}

/**
 * Ornamental border band — scallops, dots and tiny flowers in a repeating
 * SVG pattern, echoing the painted borders framing truck panels.
 */
export function OrnamentBorder({ className = '', height = 34 }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={`block w-full ${className}`} height={height} aria-hidden="true">
      <defs>
        <pattern id={`orn-${id}`} width="64" height="34" patternUnits="userSpaceOnUse">
          {/* scallop arches */}
          <path d="M0 34 Q16 10 32 34 Q48 10 64 34" fill="none" stroke="#ffd31a" strokeWidth="1.6" />
          <path d="M0 34 Q16 18 32 34 Q48 18 64 34" fill="none" stroke="#ff2e88" strokeWidth="1.2" />
          {/* little four-petal flower */}
          <g transform="translate(32 10)">
            {[0, 90, 180, 270].map((r, i) => (
              <ellipse key={r} rx="2.6" ry="5.5" cy="-5" fill={i % 2 ? '#18d6c8' : '#ff8a1f'} transform={`rotate(${r})`} />
            ))}
            <circle r="2.3" fill="#ffd31a" />
          </g>
          <circle cx="0" cy="10" r="2.2" fill="#2f5bff" />
          <circle cx="64" cy="10" r="2.2" fill="#2f5bff" />
          <circle cx="16" cy="25" r="1.6" fill="#1fd17a" />
          <circle cx="48" cy="25" r="1.6" fill="#1fd17a" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#orn-${id})`} />
    </svg>
  )
}

/** Thin centred divider with a flower and tapering lines. */
export function OrnamentDivider({ className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-marigold/80 sm:w-28" />
      <span className="h-1.5 w-1.5 rotate-45 bg-rose" />
      <FlowerMark size={26} />
      <span className="h-1.5 w-1.5 rotate-45 bg-turquoise" />
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-marigold/80 sm:w-28" />
    </div>
  )
}

/** Corner flourish for framed panels. */
export function CornerFlourish({ className = '', color = '#ffd31a' }) {
  return (
    <svg viewBox="0 0 60 60" className={className} aria-hidden="true">
      <path d="M2 58 V20 Q2 2 20 2 H58" fill="none" stroke={color} strokeWidth="1.5" />
      <path d="M8 58 V24 Q8 8 24 8 H58" fill="none" stroke={color} strokeOpacity=".45" strokeWidth="1" />
      <circle cx="20" cy="20" r="4" fill="#ff2e88" />
      <circle cx="20" cy="20" r="1.6" fill="#ffd31a" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={32 + i * 9} cy="14" r="1.6" fill={PALETTE[i + 2]} />
      ))}
      {[0, 1, 2].map((i) => (
        <circle key={i} cx="14" cy={32 + i * 9} r="1.6" fill={PALETTE[i + 2]} />
      ))}
    </svg>
  )
}

/** A rich mandala used as decorative background art in sections. */
export function Mandala({ className = '', rings = 4 }) {
  const petal = (len, w) => `M0 0C${w} ${-len * 0.25} ${w * 0.9} ${-len * 0.75} 0 ${-len}C${-w * 0.9} ${-len * 0.75} ${-w} ${-len * 0.25} 0 0Z`
  const cfg = [
    { n: 24, len: 96, w: 14, r: 40 },
    { n: 16, len: 70, w: 16, r: 28 },
    { n: 12, len: 50, w: 14, r: 18 },
    { n: 8, len: 32, w: 11, r: 8 },
  ].slice(0, rings)
  return (
    <svg viewBox="-150 -150 300 300" className={className} aria-hidden="true">
      <circle r="146" fill="none" stroke="#ffd31a" strokeOpacity=".35" strokeDasharray="2 6" />
      <circle r="138" fill="none" stroke="#18d6c8" strokeOpacity=".3" />
      {cfg.map((c, k) => (
        <g key={k}>
          {Array.from({ length: c.n }, (_, i) => (
            <g key={i} transform={`rotate(${(360 / c.n) * i + (k % 2 ? 180 / c.n : 0)}) translate(0 ${-c.r})`}>
              <path d={petal(c.len, c.w)} fill={PALETTE[(i + k) % PALETTE.length]} fillOpacity=".85" stroke="#fff3c4" strokeOpacity=".5" strokeWidth=".6" />
              <path d={petal(c.len * 0.55, c.w * 0.45)} transform={`translate(0 ${-c.len * 0.15})`} fill={PALETTE[(i + k + 3) % PALETTE.length]} />
            </g>
          ))}
        </g>
      ))}
      <circle r="12" fill="#ffd31a" />
      <circle r="6" fill="#2f5bff" />
    </svg>
  )
}
