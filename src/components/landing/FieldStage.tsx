import { CORNERS, FIELD_PX, fieldStats, IMAGE, SITE_CENTER } from './fieldGeometry'

// The measured site in 3D. The plane is laid out at the size it is finally seen at (the camera only shrinks it, never
// magnifies it), so the photo, the outline, the points and the labels are drawn at full resolution. On the plane: the ground outside
// dimmed (data-geo-dim), the lot's fill (data-geo-fill), a glow and a fine outline (data-geo-line), numbered points like the app's
// (data-geo-point) and walls standing on the boundary (data-geo-wall: the lot in 3D). No callouts or coordinates. The distance falls out of focus; the photo's edges fade into the page.

const pct = ([x, y]: [number, number]) => ({ left: `${(x / IMAGE.width) * 100}%`, top: `${(y / IMAGE.height) * 100}%` })
/** the walls' height (vw) */
const WALL = 2.4
/** the light band that passes over the lot (image px) */
export const SCAN = 420
const cx = SITE_CENTER.x * 100
const cy = SITE_CENTER.y * 100

/** each boundary edge: where it starts (percent of the plane), its length (percent of the plane's width) and its direction */
const edges = FIELD_PX.map((a, i) => {
  const b = FIELD_PX[(i + 1) % FIELD_PX.length]
  return { a, len: (Math.hypot(b[0] - a[0], b[1] - a[1]) / IMAGE.width) * 100, deg: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI }
})

export function FieldReadout() {
  const { acres, sqft, perimeterFt } = fieldStats()
  return (
    <div>
      <dl className="grid grid-cols-3 gap-6 border-t border-line pt-6">
        <div>
          <dt className="text-sm text-ink-3">Area</dt>
          <dd className="font-display text-4xl font-light tabular-nums text-ink">
            <span data-geo-acres data-value={acres.toFixed(2)}>
              {acres.toFixed(2)}
            </span>
            <span className="ml-1.5 text-lg text-ink-2">acres</span>
          </dd>
          <dd className="mt-0.5 text-sm tabular-nums text-ink-3">{Math.round(sqft).toLocaleString('en-US')} sq ft</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-3">Perimeter</dt>
          <dd className="font-display text-4xl font-light tabular-nums text-ink">
            <span data-geo-perimeter data-value={perimeterFt}>
              {perimeterFt.toLocaleString('en-US')}
            </span>
            <span className="ml-1.5 text-lg text-ink-2">ft</span>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-3">Points</dt>
          <dd className="font-display text-4xl font-light tabular-nums text-ink">{CORNERS.length}</dd>
        </div>
      </dl>
    </div>
  )
}

export default function FieldStage({ className = '' }: { className?: string }) {
  const linePath = `M${FIELD_PX.map((p) => p.join(' ')).join(' L')} Z`
  const fieldPoints = FIELD_PX.map((p) => p.join(',')).join(' ')
  const outside = `M0 0 H${IMAGE.width} V${IMAGE.height} H0 Z ${linePath}`
  const xs = FIELD_PX.map((p) => p[0])
  const ys = FIELD_PX.map((p) => p[1])
  const [bx0, bx1, by0, by1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  // the lot's own topography: the brand's contour rings, centred on the lot and clipped to its boundary
  const lx = FIELD_PX.reduce((sum, p) => sum + p[0], 0) / FIELD_PX.length
  const ly = FIELD_PX.reduce((sum, p) => sum + p[1], 0) / FIELD_PX.length
  const lotRings = Array.from({ length: 11 }, (_, i) => {
    const r = 28 + i * 34
    let d = ''
    for (let j = 0; j <= 72; j++) {
      const a = (j / 72) * Math.PI * 2
      const wob = 1 + 0.09 * Math.sin(3 * a + i * 0.7) + 0.05 * Math.sin(5 * a - i * 1.3)
      d += `${j ? 'L' : 'M'}${(lx + r * 1.25 * wob * Math.cos(a)).toFixed(1)} ${(ly + r * 0.95 * wob * Math.sin(a)).toFixed(1)}`
    }
    return d + 'Z'
  })
  return (
    <div className={`relative overflow-hidden [perspective:1600px] ${className}`}>
      <div
        data-geo-plane
        className="absolute left-1/2 top-1/2 aspect-[1.6] w-[390%] [transform-style:preserve-3d] lg:w-[max(148vw,1875px)]"
        style={{ transform: `translate(-${cx}%, -${cy}%)`, transformOrigin: `${cx}% ${cy}%` }}
      >
        {/* the photo and its drawing; the edges fade into the page */}
        <div
          className="absolute inset-0"
          style={{
            WebkitMaskImage: `radial-gradient(ellipse 40% 43% at ${cx}% ${cy}%, #000 45%, transparent 100%)`,
            maskImage: `radial-gradient(ellipse 40% 43% at ${cx}% ${cy}%, #000 45%, transparent 100%)`,
          }}
        >
          <img
            src={IMAGE.src}
            srcSet={`${IMAGE.srcSmall} 1800w, ${IMAGE.src} 3600w`}
            sizes="(min-width: 1024px) 150vw, 390vw"
            alt="Aerial photo of a vacant commercial lot by Fresno Yosemite International Airport"
            className="absolute inset-0 h-full w-full select-none [filter:contrast(1.16)_saturate(0.92)_brightness(0.96)]"
            draggable={false}
            decoding="async"
          />
          {/* the grade: cool green-teal in the shadows, warm in the light */}
          <div className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: 'linear-gradient(160deg, rgba(255,214,160,0.55) 0%, rgba(40,90,80,0.65) 55%, rgba(10,30,28,0.8) 100%)' }} />
          {/* a slow light moving over the ground */}
          <div className="geo-sweep pointer-events-none absolute inset-0 mix-blend-overlay" />
          <svg viewBox={`0 0 ${IMAGE.width} ${IMAGE.height}`} className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <linearGradient id="lot-sheen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0.14" />
                <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <pattern id="survey-grid" width="120" height="120" patternUnits="userSpaceOnUse">
                <path d="M120 0H0V120" fill="none" stroke="#f6e3bb" strokeWidth="1" strokeOpacity="0.07" />
              </pattern>
              <pattern id="lot-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                <path d="M36 0H0V36" fill="none" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.11" />
              </pattern>
              <linearGradient id="scan-band" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="0.82" stopColor="#fff4e0" stopOpacity="0.32" />
                <stop offset="0.97" stopColor="#ffffff" stopOpacity="0.85" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="corner-halo">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
                <stop offset="0.35" stopColor="#fff4e0" stopOpacity="0.2" />
                <stop offset="1" stopColor="#fff4e0" stopOpacity="0" />
              </radialGradient>
              <clipPath id="lot-clip">
                <polygon points={fieldPoints} />
              </clipPath>
            </defs>
            <rect width={IMAGE.width} height={IMAGE.height} fill="url(#survey-grid)" data-geo-grid />
            {/* no painted fill. The ground around the lot goes to a cool, desaturated
                night (data-geo-cool, data-geo-dim) and the lot keeps its own real colour, lit from above */}
            <path data-geo-cool fillRule="evenodd" d={outside} fill="#1a2c40" style={{ mixBlendMode: 'color' }} opacity="0.7" />
            <path data-geo-dim fillRule="evenodd" d={outside} fill="#05070a" opacity="0.58" />
            <g data-geo-fill>
              <polygon points={fieldPoints} fill="#ffffff" style={{ mixBlendMode: 'soft-light' }} opacity="0.2" />
              <polygon points={fieldPoints} fill="url(#lot-sheen)" style={{ mixBlendMode: 'screen' }} />
              <g clipPath="url(#lot-clip)">
                <rect x={bx0} y={by0} width={bx1 - bx0} height={by1 - by0} fill="url(#lot-grid)" />
                <g fill="none" stroke="#ffffff">
                  {lotRings.map((d, i) => (
                    <path key={i} d={d} strokeWidth={i % 4 === 3 ? 1.6 : 0.9} strokeOpacity={i % 4 === 3 ? 0.3 : 0.13} />
                  ))}
                </g>
              </g>
            </g>
            {/* once the line closes, a band of light passes over the lot (the measurement being taken) */}
            <g clipPath="url(#lot-clip)" style={{ mixBlendMode: 'screen' }}>
              <rect data-geo-scan x={bx0 - SCAN} y={by0 - 40} width={SCAN} height={by1 - by0 + 80} fill="url(#scan-band)" opacity="0" />
            </g>
            {/* before the line has charted it, the lot is as dark as the ground around it; it lights up once the line closes */}
            <polygon data-geo-cover points={fieldPoints} fill="#05070a" opacity="0.45" />
            {/* the trace: a white-hot line over a warm bloom, and a brighter head running ahead of it (data-geo-tail) */}
            <path d={linePath} stroke="#ffe9c4" strokeOpacity="0.16" strokeWidth="30" strokeLinejoin="round" fill="none" data-geo-glow />
            <path d={linePath} stroke="#fff4e0" strokeOpacity="0.38" strokeWidth="11" strokeLinejoin="round" fill="none" data-geo-glow />
            <path data-geo-line d={linePath} stroke="#ffffff" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" fill="none" />
            <path data-geo-tail d={linePath} stroke="#ffffff" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" fill="none" opacity="0" />
            <g data-geo-pen opacity="0">
              <circle r="52" fill="#fff4e0" opacity="0.08" />
              <circle r="22" fill="#ffffff" opacity="0.28" />
              <circle r="8" fill="#ffffff" />
            </g>
            {/* each corner (a light only, no number): a light that comes on when the line reaches it, with a
                ping spreading on the ground; the count is in the readout */}
            {CORNERS.map((i) => [FIELD_PX[i], i] as const).map(([[x, y], i]) => (
              <g key={`base-${x}-${y}`}>
                <circle data-geo-ping cx={x} cy={y} r="10" fill="none" stroke="#ffffff" strokeWidth="3" opacity="0" />
                <g data-geo-base data-i={i}>
                  <circle cx={x} cy={y} r="46" fill="url(#corner-halo)" />
                  <circle cx={x} cy={y} r="13" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.5" />
                  <circle cx={x} cy={y} r="7" fill="#ffffff" />
                </g>
              </g>
            ))}
          </svg>
        </div>
        {/* the walls: the boundary standing up off the ground */}
        {edges.map((e, i) => (
          <div
            key={`wall-${i}`}
            className="pointer-events-none absolute [transform-style:preserve-3d]"
            style={{ ...pct(e.a), width: `${e.len}%`, height: `${WALL}vw`, marginTop: `-${WALL}vw`, transformOrigin: '0 100%', transform: `rotateZ(${e.deg}deg) rotateX(-90deg)` }}
          >
            <div
              data-geo-wall
              className="h-full w-full origin-bottom border-t border-white/70 bg-gradient-to-t from-white/30 via-white/[0.07] to-transparent"
            />
          </div>
        ))}
      </div>
      {/* the distance falls out of focus (tilt-shift): only where the far ground is, and only on wide screens */}
      <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-[42%] backdrop-blur-[5px] [mask-image:linear-gradient(to_bottom,#000_25%,transparent)] lg:block" />
      <p className="absolute bottom-4 left-6 text-xs text-ink-4">Imagery: USDA NAIP, Fresno County, California</p>
    </div>
  )
}
