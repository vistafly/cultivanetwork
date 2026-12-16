// The closing phone as a solid, three-dimensional object, not a flat card:
// behind the screen (PhoneFrame, at depth 0) the body is built from thin slices stepping back in depth, each a rounded rectangle the
// phone's size. Seen at an angle, their edges form the phone's side: a warm titanium band, brightest where the rounded edge faces you,
// with the side buttons standing out from it. The parent sets transform-style: preserve-3d and the perspective comes from its parent.
// Pure CSS, a couple of dozen plain layers: no images, no WebGL.

const SLICES = 18
/** the body's depth in px at the phone's full width (300 px): about the proportions of a real phone */
const DEPTH = 24

function sliceBackground(round: number) {
  // the side's lightness: dim at the front and back edges, bright where the rounded side turns toward the viewer
  const l = 13 + 24 * round
  return `linear-gradient(90deg, hsl(32 5% ${l + 16}%) 0%, hsl(32 4% ${l}%) 5%, hsl(32 3% ${l * 0.5}%) 50%, hsl(32 4% ${l}%) 95%, hsl(32 5% ${l + 16}%) 100%)`
}

export function PhoneBody() {
  return (
    <>
      {Array.from({ length: SLICES }, (_, i) => {
        const t = (i + 1) / SLICES
        const round = Math.sin(Math.PI * t)
        const back = i === SLICES - 1
        const buttons = i >= 5 && i <= 11
        return (
          <div
            key={i}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[46px]"
            style={{
              transform: `translateZ(${(-t * DEPTH).toFixed(2)}px)`,
              background: back ? 'linear-gradient(160deg, #2a2724 0%, #151412 55%, #0d0c0b 100%)' : sliceBackground(round),
            }}
          >
            {buttons && (
              <>
                {/* left: action button and the two volume buttons; right: the side button */}
                <span
                  className="absolute -left-[3px] top-[15%] h-[3.6%] w-[4px] rounded-l-[2px]"
                  style={{ background: sliceBackground(round * 0.9) }}
                />
                <span
                  className="absolute -left-[3px] top-[22%] h-[7%] w-[4px] rounded-l-[2px]"
                  style={{ background: sliceBackground(round * 0.9) }}
                />
                <span
                  className="absolute -left-[3px] top-[31%] h-[7%] w-[4px] rounded-l-[2px]"
                  style={{ background: sliceBackground(round * 0.9) }}
                />
                <span
                  className="absolute -right-[3px] top-[25%] h-[11%] w-[4px] rounded-r-[2px]"
                  style={{ background: sliceBackground(round * 0.9) }}
                />
              </>
            )}
          </div>
        )
      })}
    </>
  )
}

/** the front's finish: a fine polished bevel around the glass and a faint fixed gloss across the screen */
export function PhoneGlass() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[46px] [transform:translateZ(0.6px)]"
        style={{
          boxShadow:
            'inset 0 0 0 1px rgba(255,244,228,0.16), inset 0 0 0 2.5px rgba(0,0,0,0.55), inset 0 1px 1px 2px rgba(255,244,228,0.06)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-[9px] rounded-[38px] [transform:translateZ(0.6px)]"
        style={{ background: 'linear-gradient(118deg, rgba(255,255,255,0.075) 0%, rgba(255,255,255,0.02) 28%, transparent 42%)' }}
      />
    </>
  )
}
