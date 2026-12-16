import { memo } from 'react'

// Topographic contour lines: the ground under the network. Deterministic (no randomness), so the same lines
// draw on every visit. Each ring is a closed, slightly irregular loop around (cx, cy).
interface ContoursProps {
  className?: string
  rings?: number
  width?: number
  height?: number
  cx?: number
  cy?: number
  /** base radius step between rings */
  step?: number
}

function ringPath(cx: number, cy: number, r: number, k: number, points = 72): string {
  let d = ''
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2
    const wobble =
      1 +
      0.08 * Math.sin(3 * a + k * 0.7) +
      0.05 * Math.sin(5 * a - k * 1.3) +
      0.03 * Math.cos(7 * a + k * 0.4)
    const rx = r * 1.35 * wobble
    const ry = r * 0.82 * wobble
    const x = cx + rx * Math.cos(a)
    const y = cy + ry * Math.sin(a)
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return d + 'Z'
}

function Contours({ className, rings = 14, width = 1200, height = 900, cx = 760, cy = 420, step = 46 }: ContoursProps) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true" fill="none" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: rings }, (_, i) => (
        <path
          key={i}
          data-contour
          d={ringPath(cx, cy, 30 + i * step, i)}
          stroke="currentColor"
          strokeWidth={i % 5 === 4 ? 1.1 : 0.6}
          opacity={i % 5 === 4 ? 0.55 : 0.32}
        />
      ))}
    </svg>
  )
}

export default memo(Contours)
