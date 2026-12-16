import { useEffect, useMemo, useRef, useState } from 'react'
import LiveContours from '../components/brand/LiveContours'
import { founders } from '../components/landing/foundersData'
import { toneMap } from '../components/landing/founderTone'
import { addFaces, arriveAt, GAP, leaveAt, newPortrait } from '../components/landing/foundersMotion'
import { gsap } from '../lib/motion'

// The founders' faces on their own, as a test page: the home page's line engine and the same motion
// (foundersMotion.ts), with nothing else on the page. Scroll, or drag the slider, to move through the whole moment: the lines arriving
// from the map, the first face, the change of founder, the last face undrawn and the lines carrying on to the next section. The page is
// as tall as the moment, so its scroll position marks where in it you are. Only in development (App.tsx).

/** the moment's parts, in timeline seconds when playing at normal speed */
const ARRIVE = 3
const FACES = 8.5
const LEAVE = 3
const TOTAL = ARRIVE + FACES + LEAVE
/** the faces' own timeline length (addFaces: count * GAP, then the undraw, ~0.84) */
const FACES_UNITS = founders.length * GAP + 0.84

type Part = { name: string; at: number }
const toSec = (u: number) => ARRIVE + (u / FACES_UNITS) * FACES
const PARTS: Part[] = [
  { name: 'Lines arrive from the map', at: 0 },
  ...founders.map((f, i) => ({ name: f.name, at: toSec(i === 0 ? 0.02 : i * GAP - 0.42) })),
  { name: 'Face undrawn', at: toSec(founders.length * GAP) },
  { name: 'On to the next section', at: ARRIVE + FACES },
]

export default function FoundersLab() {
  const flow = useMemo(
    () => ({ x: 0, y: 0, swell: 0, mix: 0, on: 1, pencil: 0, leg: 0, hush: 0, aScale: 0, bScale: 1, bend: 0, s: 0 }) as Record<string, unknown> & { x: number; y: number; swell: number },
    []
  )
  const P = useMemo(() => newPortrait('calm'), [])
  const stage = useRef<HTMLDivElement>(null)
  const lot = useRef<HTMLDivElement>(null)
  const phone = useRef<HTMLDivElement>(null)
  const names = useRef<(HTMLDivElement | null)[]>([])
  const [t, setT] = useState(0) // 0 to 1 through the moment
  const [playing, setPlaying] = useState(false)
  const master = useRef<gsap.core.Timeline | null>(null)

  // the faces' light, read from the portraits
  useEffect(() => {
    let live = true
    Promise.all(founders.map((f) => toneMap(f.portrait)))
      .then((m) => live && (P.maps = m))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [P])

  // the whole moment as one paused timeline, set from the scroll position
  useEffect(() => {
    const field = flow
    Object.assign(field, { portrait: P })
    const arrive = { p: 0 }
    const leave = { p: 0 }
    const ft = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
    addFaces(ft, P, field, founders.length)
    // the founders' names where the page has its words, changing with the faces (only to tell which face is which)
    names.current.forEach((el, i) => {
      if (!el) return
      gsap.set(el, { autoAlpha: i === 0 ? 1 : 0 })
      if (i > 0) ft.to(names.current[i - 1], { autoAlpha: 0, duration: 0.3 }, i * GAP - 0.15).to(el, { autoAlpha: 1, duration: 0.3 }, i * GAP + 0.05)
    })
    ft.to(names.current[founders.length - 1], { autoAlpha: 0, duration: 0.3 }, founders.length * GAP)
    const tl = gsap.timeline({ paused: true })
    tl.fromTo(
      arrive,
      { p: 0 },
      {
        p: 1,
        duration: ARRIVE,
        ease: 'none',
        immediateRender: true,
        onUpdate: () => {
          arriveAt(arrive.p, P, field)
          // the lot sits on the map above and leaves the screen upward as the section comes up, as on the home page
          if (lot.current) lot.current.style.top = `${46 - 88 * arrive.p}vh`
        },
      },
      0
    )
    tl.fromTo(ft, { progress: 0 }, { progress: 1, duration: FACES, ease: 'none', immediateRender: false }, ARRIVE)
    // leaving: the section scrolls away and the lines travel on down to the next section's phone (the home page's closing leg)
    tl.fromTo(
      leave,
      { p: 0 },
      {
        p: 1,
        duration: LEAVE,
        ease: 'none',
        immediateRender: false,
        onUpdate: () => {
          // (calm: the face's run-down lines carry on into the phone's rings; otherwise the field's lines travel there)
          if (P.style === 'calm') leaveAt(leave.p, P, field)
          else Object.assign(field, { leg: 1, aScale: 1, bScale: 1, bend: 0, s: 0, pencil: Math.min(1, leave.p / 0.8), tint: undefined, aRings: undefined, aHide: false, tidy: false, glint: 1, stagger: 0.07 })
          if (stage.current) stage.current.style.transform = `translateY(${-100 * leave.p}vh)`
          if (phone.current) phone.current.style.transform = `translate(-50%, ${(1 - leave.p) * 75}vh)`
        },
        onReverseComplete: () => {
          Object.assign(field, { pencil: 0, mix: 0 })
          if (P.style === 'calm') Object.assign(P, { land: 0, rise: 1 })
          if (stage.current) stage.current.style.transform = ''
          if (phone.current) phone.current.style.transform = 'translate(-50%, 75vh)'
        },
      },
      ARRIVE + FACES
    )
    master.current = tl
    // the moment glides to where the scroll is, quickly but never in steps
    let target = 0
    let cur = -1
    let raf = 0
    let last = 0
    const glide = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      cur += (target - cur) * (1 - Math.exp(-dt * 6))
      if (Math.abs(target - cur) < 0.00005) cur = target
      tl.progress(cur)
      raf = cur === target ? 0 : requestAnimationFrame(glide)
    }
    const fromScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      target = Math.min(1, Math.max(0, window.scrollY / max))
      setT(target)
      if (cur < 0) {
        cur = target
        tl.progress(cur)
      } else if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(glide)
      }
    }
    fromScroll()
    window.addEventListener('scroll', fromScroll, { passive: true })
    window.addEventListener('resize', fromScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', fromScroll)
      window.removeEventListener('resize', fromScroll)
      tl.kill()
      ft.kill()
    }
  }, [flow, P])


  const seek = (p: number) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    window.scrollTo({ top: p * max, behavior: 'instant' as ScrollBehavior })
  }

  // play: the scroll moves on by itself at normal speed
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const next = window.scrollY / max + dt / TOTAL
      if (next >= 1) {
        seek(1)
        setPlaying(false)
        return
      }
      seek(next)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  // keys: space plays and pauses, the arrows step
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, [contenteditable], .pc, .pc-drawer')) return
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const now = window.scrollY / max
      if (e.key === ' ') {
        e.preventDefault()
        setPlaying((v) => !v)
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        seek(Math.min(1, Math.max(0, now + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 0.05 : 0.01))))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const sec = t * TOTAL
  const part = [...PARTS].reverse().find((p) => sec >= p.at - 0.001) ?? PARTS[0]

  return (
    <div className="relative bg-canvas text-ink" style={{ height: '560vh' }}>
      <div data-flow-field className="pointer-events-none fixed inset-0 z-0" style={{ opacity: 0.6 }} aria-hidden>
        <LiveContours
          className="block h-full w-full text-ink-4"
          rings={10}
          step={52}
          centerOn={['[data-lot-mark]', '[data-founder-faces]', '[data-closing-phone]']}
          parallax={60}
          drive={flow as never}
        />
      </div>

      {/* the lot on the map above the section (where the lines leave from) */}
      <div ref={lot} data-lot-mark className="pointer-events-none fixed left-[38%] z-0 h-6 w-6 -translate-x-1/2 -translate-y-1/2" style={{ top: '46vh' }} aria-hidden />

      {/* the founders' section: their faces' place, as on the home page */}
      <div ref={stage} className="pointer-events-none fixed inset-0 z-[1]">
        <figure data-founder-faces className="founder-portrait absolute bottom-[6vh] left-[71%] h-[min(80vh,1000px)] -translate-x-1/2">
          <figcaption className="sr-only">{founders.map((f) => `Portrait of ${f.name}`).join('; ')}</figcaption>
        </figure>
        <div className="absolute left-12 top-1/2 -translate-y-1/2">
          {founders.map((f, i) => (
            <div
              key={f.key}
              ref={(el) => {
                names.current[i] = el
              }}
              className="absolute left-0 top-0 -translate-y-1/2 whitespace-nowrap"
            >
              <div className="text-sm text-ink-3">{f.role}</div>
              <div className="font-display text-5xl font-light">{f.name}</div>
            </div>
          ))}
        </div>
      </div>

      {/* the next section's phone (a stand-in: where the lines carry on to) */}
      <div
        ref={phone}
        data-closing-phone
        className="pointer-events-none fixed left-1/2 top-[22vh] z-[1] h-[52vh] w-[25vh] rounded-[3.2vh] border border-line-strong"
        style={{ transform: 'translate(-50%, 75vh)' }}
        aria-hidden
      >
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-xs text-ink-4">Next section</span>
      </div>

      {/* the controls */}
      <div className="glass-bar fixed inset-x-0 bottom-0 z-50 border-t px-5 py-3 md:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="w-20 rounded-full border border-line-strong px-4 py-1.5 text-sm text-ink transition hover:border-ink-3"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <div className="min-w-[18rem] flex-1">
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(t * 1000)}
              onChange={(e) => seek(Number(e.target.value) / 1000)}
              aria-label="Moment"
              className="w-full accent-[var(--chrome-2)]"
            />
            {/* where each part starts, on the slider, and the parts by name to jump to */}
            <div className="relative h-1.5" aria-hidden>
              {PARTS.map((p) => (
                <span key={p.name} className="absolute top-0 h-1.5 w-px bg-ink-4" style={{ left: `${(p.at / TOTAL) * 100}%` }} />
              ))}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 text-[12px]">
              {PARTS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => seek(p.at / TOTAL + 0.0005)}
                  className={`whitespace-nowrap transition hover:text-ink ${p === part ? 'text-ink' : 'text-ink-4'}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          <div className="w-52 text-sm">
            <div className="text-ink">{part.name}</div>
            <div className="text-ink-4 tabular-nums">{(t * 100).toFixed(1)}% through</div>
          </div>
        </div>
      </div>
    </div>
  )
}
