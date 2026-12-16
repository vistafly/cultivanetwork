import { forwardRef, useId } from 'react'

// The CN monogram as one continuous stroke (traced from public/images/logo.png, 244 x 316): the C's top, down its
// left side, along the bottom, a hook back, the inner floor, up the N's first stem, down its diagonal, up the last
// stem. One path so it can be drawn as a single line.
export const MONOGRAM_PATH =
  'M228 30 H80 C51 30 30 51 30 80 V240 C30 268 51 290 79 290 H206 C217 290 225 282 225 272 C225 262 217 255 206 255 H94 C80 255 70 245 70 231 V88 C70 64 93 58 105 76 L182 196 C191 210 205 206 205 192 V68'

// Where the words run: CULTIVA along the C's
// bottom bar (it runs left to right, so the letters read upright), NETWORK down the N's diagonal.
const C_WORD_PATH = 'M79 290 H206'
const N_WORD_PATH = 'M105 76 L182 196'

export const MONOGRAM_VIEWBOX = '0 0 246 316'

interface MonogramProps {
  className?: string
  /** stroke width in the logo's own units (the logo is about 21) */
  weight?: number
  title?: string
  /** solid colour instead of the chrome gradient */
  color?: string
  /** engrave CULTIVA and NETWORK into the line (large sizes only) */
  words?: boolean
}

/** The monogram with its chrome finish. The path carries data-monogram so pages can animate it. */
const Monogram = forwardRef<SVGSVGElement, MonogramProps>(function Monogram(
  { className, weight = 21, title = 'Cultiva Network', color, words = false },
  ref
) {
  const id = useId().replace(/:/g, '')
  return (
    <svg ref={ref} viewBox={MONOGRAM_VIEWBOX} className={className} role="img" aria-label={title} fill="none">
      <defs>
        {!color && (
          <linearGradient id={`chrome-${id}`} x1="20" y1="10" x2="226" y2="306" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--chrome-1)" />
            <stop offset="0.5" stopColor="var(--chrome-2)" />
            <stop offset="1" stopColor="var(--chrome-3)" />
          </linearGradient>
        )}
        {words && (
          <>
            <path id={`cw-${id}`} d={C_WORD_PATH} />
            <path id={`nw-${id}`} d={N_WORD_PATH} />
          </>
        )}
      </defs>
      <path
        data-monogram
        d={MONOGRAM_PATH}
        stroke={color ?? `url(#chrome-${id})`}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {words && (
        <g
          data-monogram-words
          aria-hidden
          fill="var(--canvas)"
          fontFamily="var(--font-sans)"
          fontWeight={650}
          fontSize={9.5}
          letterSpacing={4.2}
          dominantBaseline="central"
        >
          <text>
            <textPath href={`#cw-${id}`} startOffset="50%" textAnchor="middle">
              CULTIVA
            </textPath>
          </text>
          <text>
            <textPath href={`#nw-${id}`} startOffset="50%" textAnchor="middle">
              NETWORK
            </textPath>
          </text>
        </g>
      )}
    </svg>
  )
})

export default Monogram
