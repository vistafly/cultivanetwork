import { useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from '../../lib/motion'
import { pageScrollTo } from '../../lib/smoothScroll'

// The section scrubber: a thin rail on the right edge that shows how far down the page you are,
// one segment per section. Hover it (or press and hold it on a phone) and it opens into an index of the sections; a name takes you to
// that section, and dragging along the rail scrubs through the page. It works from the keyboard too (a slider: up / down go to the
// section above / below, Home / End to the ends).
//
// Every section gets an equal share of the rail, whatever its length; within its segment the rail maps evenly onto the stretch of
// scrolling while that section is the one on screen (its top crossing the middle of the screen, to the next one's). The pinned scenes
// are measured by their pin spacers, so a scene that holds still for a while gets that whole stretch.

export type ScrubSection = {
  /** the name in the index */
  name: string
  /** the section, by selector; the first that is on the page (wide and narrow layouts have their own sections) */
  sel: string[]
}

type Stop = { name: string; land: number; enter: number }

const HOLD_MS = 260 // a finger held this long on the rail starts a scrub; moved sooner, it is an ordinary scroll

export function SectionScrubber({ sections }: { sections: ScrubSection[] }) {
  const root = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const fills = useRef<(HTMLSpanElement | null)[]>([])
  const lit = useRef<HTMLSpanElement>(null) // the lit copy of the ticks
  // the name beside the scale: the one showing and the one it is turning from (each change gets a new key, so the letters animate again)
  const [label, setLabel] = useState<{ cur: string; prev: string; key: number }>({ cur: '', prev: '', key: 0 })
  const stops = useRef<Stop[]>([])
  const [names, setNames] = useState<string[]>([])
  const [current, setCurrent] = useState(0)
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = root.current
    const track = rail.current
    if (!el || !track) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const header = () => document.querySelector('header')?.getBoundingClientRect().height ?? 0
    const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight)

    // ---- where each section is ----------------------------------------------------------------------------------------------------
    const measure = () => {
      const max = maxScroll()
      const found: Stop[] = []
      for (const s of sections) {
        const node = s.sel.map((q) => document.querySelector<HTMLElement>(q)).find((n) => n && n.offsetHeight > 0)
        if (!node) continue
        const box = (node.closest('.pin-spacer') as HTMLElement | null) ?? node
        const top = box.getBoundingClientRect().top + scrollY
        const pinned = box !== node
        found.push({ name: s.name, land: Math.min(max, Math.max(0, pinned ? top : top - header())), enter: top - innerHeight * 0.5 })
      }
      // in page order, inside the scrollable range, never running backwards; the first starts at the top
      found.forEach((f, i) => {
        f.enter = i === 0 ? 0 : Math.min(max, Math.max(found[i - 1].enter + 1, f.enter))
      })
      stops.current = found
      setNames((prev) => (prev.join('|') === found.map((f) => f.name).join('|') ? prev : found.map((f) => f.name)))
      paint()
    }

    // rail position (0..1) <-> scroll position (px): equal segments, each mapped evenly onto its own section's stretch
    const ends = () => [...stops.current.map((s) => s.enter), maxScroll()]
    const railToScroll = (r: number) => {
      const e = ends()
      const n = stops.current.length
      if (!n) return 0
      const x = Math.min(n, Math.max(0, r * n))
      const k = Math.min(n - 1, Math.floor(x))
      return e[k] + (x - k) * (e[k + 1] - e[k])
    }
    const scrollToRail = (y: number) => {
      const e = ends()
      const n = stops.current.length
      if (!n) return 0
      let k = 0
      while (k < n - 1 && y >= e[k + 1]) k++
      const span = Math.max(1, e[k + 1] - e[k])
      return Math.min(1, (k + Math.min(1, Math.max(0, (y - e[k]) / span))) / n)
    }

    // ---- the rail follows the page ------------------------------------------------------------------------------------------------
    let shownNow = false
    const lastFill = new WeakMap<HTMLElement, number>() // each section's fill as last written
    let lastR = -1
    let lastLit = -1
    const paint = () => {
      const n = stops.current.length
      if (!n) return
      const r = scrollToRail(scrollY)
      const x = r * n
      // only what has changed is written
      fills.current.forEach((f, k) => {
        if (!f) return
        const v = Math.min(1, Math.max(0, x - k))
        if (lastFill.get(f) === v) return
        lastFill.set(f, v)
        f.style.transform = `scaleY(${v})`
      })
      if (thumb.current && r !== lastR) thumb.current.style.top = `${r * 100}%`
      lastR = r
      // the ticks light up round where you are (a lit copy of them, masked round this place, rather than each tick restyled)
      if (lit.current && r !== lastLit) lit.current.style.setProperty('--at', `${(r * 100).toFixed(3)}%`)
      lastLit = r
      const k = Math.min(n - 1, Math.floor(x))
      setCurrent((c) => (c === k ? c : k))
      const now = String(Math.round(r * 100))
      if (track.getAttribute('aria-valuenow') !== now) track.setAttribute('aria-valuenow', now)
      const name = stops.current[k]?.name ?? ''
      if (track.getAttribute('aria-valuetext') !== name) track.setAttribute('aria-valuetext', name)
      // it stays out of the way on the opening screen, and shows once the page is moving
      const show = scrollY > 24
      if (show !== shownNow) {
        shownNow = show
        setShown(show)
      }
    }
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        paint()
      })
    }

    // ---- moving the page: a target the page chases, so a drag glides instead of jumping -----------------------------------------
    let target: number | null = null
    let chase = 0
    const step = () => {
      chase = 0
      if (target === null) return
      const d = target - scrollY
      if (Math.abs(d) < 0.6) {
        pageScrollTo(target, false)
        target = null
        return
      }
      pageScrollTo(scrollY + d * (reduce ? 1 : 0.32), false)
      chase = requestAnimationFrame(step)
    }
    const goTo = (y: number) => {
      target = Math.min(maxScroll(), Math.max(0, y))
      if (!chase) chase = requestAnimationFrame(step)
    }
    const land = (k: number) => {
      const s = stops.current[k]
      if (!s) return
      target = null
      pageScrollTo(s.land, !reduce)
    }
    const railAt = (clientY: number) => {
      const b = track.getBoundingClientRect()
      return Math.min(1, Math.max(0, (clientY - b.top) / Math.max(1, b.height)))
    }

    // ---- mouse and pen: hover opens it, a press or a drag on the rail scrubs ------------------------------------------------------
    let dragging = false
    let closeT = 0
    const openUp = () => {
      clearTimeout(closeT)
      setOpen(true)
    }
    const closeSoon = () => {
      clearTimeout(closeT)
      closeT = window.setTimeout(() => {
        if (!dragging && !el.contains(document.activeElement)) setOpen(false)
      }, 380)
    }
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') openUp()
    }
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') closeSoon()
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return
      if ((e.target as HTMLElement).closest('[data-scrub-name]')) return // a name: its own click
      e.preventDefault()
      dragging = true
      track.setPointerCapture(e.pointerId)
      openUp()
      goTo(railToScroll(railAt(e.clientY)))
    }
    const onMove = (e: PointerEvent) => {
      if (dragging) goTo(railToScroll(railAt(e.clientY)))
    }
    const onUp = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      try {
        track.releasePointerCapture(e.pointerId)
      } catch {
        /* already released */
      }
      if (!el.matches(':hover')) closeSoon()
    }

    // ---- touch: a finger held still on the rail scrubs; one that moves first is an ordinary scroll -----------------------------
    let holdT = 0
    let holding = false
    let startY = 0
    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement).closest('[data-scrub-name]')) return
      startY = e.touches[0].clientY
      clearTimeout(holdT)
      holdT = window.setTimeout(() => {
        holding = true
        openUp()
        try {
          navigator.vibrate?.(8)
        } catch {
          /* no vibration */
        }
        goTo(railToScroll(railAt(startY)))
      }, HOLD_MS)
    }
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY
      if (!holding) {
        if (Math.abs(y - startY) > 8) clearTimeout(holdT) // a scroll: hands off
        return
      }
      e.preventDefault()
      goTo(railToScroll(railAt(y)))
    }
    const onTouchEnd = () => {
      clearTimeout(holdT)
      if (holding) {
        holding = false
        closeSoon()
      }
    }

    // ---- keyboard ----------------------------------------------------------------------------------------------------------------
    const onKey = (e: KeyboardEvent) => {
      const s = stops.current
      if (!s.length) return
      const y = scrollY + 2
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        const k = s.findIndex((x) => x.land > y)
        land(k < 0 ? s.length - 1 : k)
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        let k = 0
        s.forEach((x, i) => {
          if (x.land < y - 4) k = i
        })
        land(k)
      } else if (e.key === 'Home') land(0)
      else if (e.key === 'End') {
        target = null // a glide still running from a drag would pull the page back
        pageScrollTo(maxScroll(), !reduce)
      }
      else return
      e.preventDefault()
    }
    const onNameClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-scrub-name]')
      if (!b) return
      land(Number(b.dataset.scrubName))
    }
    // any other scroll (a wheel, a key, the page's own links) takes the page back from a glide in flight
    const cancelGlide = () => {
      if (!dragging && !holding) target = null
    }

    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('focusin', openUp)
    el.addEventListener('focusout', closeSoon)
    el.addEventListener('click', onNameClick)
    track.addEventListener('pointerdown', onDown)
    track.addEventListener('pointermove', onMove)
    track.addEventListener('pointerup', onUp)
    track.addEventListener('pointercancel', onUp)
    track.addEventListener('touchstart', onTouchStart, { passive: true })
    track.addEventListener('touchmove', onTouchMove, { passive: false })
    track.addEventListener('touchend', onTouchEnd)
    track.addEventListener('touchcancel', onTouchEnd)
    track.addEventListener('keydown', onKey)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('wheel', cancelGlide, { passive: true })
    addEventListener('resize', measure)
    // the pinned scenes add their scroll when they are built, and fonts and images change the page's height late
    ScrollTrigger.addEventListener('refresh', measure)
    const late = window.setTimeout(measure, 1200)
    measure()

    return () => {
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('focusin', openUp)
      el.removeEventListener('focusout', closeSoon)
      el.removeEventListener('click', onNameClick)
      track.removeEventListener('pointerdown', onDown)
      track.removeEventListener('pointermove', onMove)
      track.removeEventListener('pointerup', onUp)
      track.removeEventListener('pointercancel', onUp)
      track.removeEventListener('touchstart', onTouchStart)
      track.removeEventListener('touchmove', onTouchMove)
      track.removeEventListener('touchend', onTouchEnd)
      track.removeEventListener('touchcancel', onTouchEnd)
      track.removeEventListener('keydown', onKey)
      removeEventListener('scroll', onScroll)
      removeEventListener('wheel', cancelGlide)
      removeEventListener('resize', measure)
      ScrollTrigger.removeEventListener('refresh', measure)
      clearTimeout(late)
      clearTimeout(closeT)
      clearTimeout(holdT)
      cancelAnimationFrame(raf)
      cancelAnimationFrame(chase)
    }
  }, [sections])


  // the section you are in, by name, beside the scale: it stays for as long as you are in the section, in one place, and, on reaching
  // the next section, morphs into the new name: the old letters dissolve as the new ones form, one after another
  const curName = names[current] ?? ''
  useEffect(() => {
    setLabel((l) => (l.cur === curName ? l : { cur: curName, prev: l.cur, key: l.key + 1 }))
  }, [curName])
  // once the change has played, the old name is gone from the page (left behind, it doubled the new one and read as a blur)
  useEffect(() => {
    if (!label.prev) return
    const t = window.setTimeout(() => setLabel((l) => (l.key === label.key ? { ...l, prev: '' } : l)), 900)
    return () => clearTimeout(t)
  }, [label.key, label.prev])

  const n = Math.max(1, names.length)
  const showNames = open ? 'pointer-events-auto opacity-100 translate-x-0' : 'pointer-events-none opacity-0 translate-x-1.5'
  const sliderProps = {
    ref: rail,
    role: 'slider',
    tabIndex: 0,
    'aria-label': 'Page sections',
    'aria-orientation': 'vertical' as const,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
  }
  const fillRef = (k: number) => (f: HTMLSpanElement | null) => {
    fills.current[k] = f
  }

  return (
    <div
      ref={root}
      data-scrubber
      className={`pc-fit fixed inset-y-0 right-0 z-40 my-auto flex w-12 items-center justify-end transition-[height,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? 'h-[clamp(280px,52vh,480px)]' : 'h-[clamp(140px,28vh,280px)]'
      } ${shown || open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
        <>
          {/* scale: a surveyor's scale, a tick for every section and finer ticks between; where you are, the ticks light up,
              and the name of a section you reach shows beside it for a moment */}
          <ol aria-hidden={!open} className="pointer-events-none absolute inset-y-0 right-11 w-0">
            {names.map((name, k) => (
              <li key={name} className="absolute right-0 -translate-y-1/2" style={{ top: `${(k / n) * 100}%` }}>
                <button
                  type="button"
                  data-scrub-name={k}
                  tabIndex={open ? 0 : -1}
                  className={`whitespace-nowrap py-1 text-[12px] tracking-[0.02em] transition-[opacity,transform,color] duration-500 [text-shadow:0_1px_12px_rgb(15_17_13)] ${showNames} ${
                    k === current ? 'text-ink' : 'text-ink-3 hover:text-ink'
                  }`}
                  style={{ transitionDelay: open ? `${k * 35}ms` : '0ms' }}
                >
                  {name}
                </button>
              </li>
            ))}
          </ol>
          <div
            {...sliderProps}
            className="relative mr-4 h-full w-5 cursor-grab touch-pan-y select-none outline-none focus-visible:ring-1 focus-visible:ring-ink-3 active:cursor-grabbing"
          >
            {/* the baseline, lit where you have been */}
            <span aria-hidden className="absolute inset-y-0 right-0 w-px bg-ink/[0.12]" />
            {names.map((name, k) => (
              <span key={name} aria-hidden className="absolute right-0 w-px overflow-hidden" style={{ top: `${(k / n) * 100}%`, height: `${100 / n}%` }}>
                <span ref={fillRef(k)} className="absolute inset-0 origin-top scale-y-0 bg-ink/60" />
              </span>
            ))}
            {/* the ticks: long at each section, short between; over them their lit copy, longer and glowing, shown only round where you
                are (scrub-lit, index.css: a soft band of mask that the page moves with --at) */}
            {[false, true].map((on) => (
              <span key={String(on)} ref={on ? lit : undefined} aria-hidden className={`pointer-events-none absolute inset-0 ${on ? 'scrub-lit' : ''}`}>
                {Array.from({ length: n * 5 + 1 }, (_, t) => (
                  <span
                    key={t}
                    className={`absolute right-0 h-px origin-right bg-ink ${t % 5 === 0 ? 'w-3.5' : 'w-1.5'}`}
                    style={{
                      top: `${(t / (n * 5)) * 100}%`,
                      opacity: on ? 1 : t % 5 === 0 ? 0.34 : 0.15,
                      transform: on ? `scaleX(${t % 5 === 0 ? 1.55 : 2.4})` : undefined,
                    }}
                  />
                ))}
              </span>
            ))}
            {/* the name rides beside the lit ticks and stays in one spot; on reaching a new section it morphs
                there, letter by letter (scrub-morph, index.css), instead of jumping */}
            <span ref={thumb} aria-hidden className="pointer-events-none absolute right-0 h-0 w-0" style={{ top: '0%' }}>
              <span className={`absolute right-7 top-0 h-4 -translate-y-1/2 transition-opacity duration-500 ${shown && !open ? 'opacity-100' : 'opacity-0'}`}>
                {label.prev && (
                  <span key={`p${label.key}`} className="scrub-word scrub-out">
                    {[...label.prev].map((ch, i) => (
                      <span key={i} style={{ animationDelay: `${i * 10}ms` }}>
                        {ch === ' ' ? '\u00a0' : ch}
                      </span>
                    ))}
                  </span>
                )}
                <span key={`c${label.key}`} className="scrub-word scrub-in">
                  {[...label.cur].map((ch, i) => (
                    <span key={i} style={{ animationDelay: `${190 + i * 22}ms` }}>
                      {ch === ' ' ? '\u00a0' : ch}
                    </span>
                  ))}
                </span>
              </span>
            </span>
          </div>
        </>
    </div>
  )
}
