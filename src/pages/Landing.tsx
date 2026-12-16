import { lazy, Suspense, useEffect, useRef } from 'react'
import { IoLogoApple } from 'react-icons/io5'
import { Link } from 'react-router-dom'
import LiveContours from '../components/brand/LiveContours'
import { PhoneBody, PhoneGlass } from '../components/landing/PhoneBody'
import Monogram from '../components/brand/Monogram'
import { LegalLink } from '../components/common/LegalSheet'
import { FieldReadout } from '../components/landing/FieldStage'
import { siteState } from '../components/landing/siteState'
import { FounderChapter, FounderFaces } from '../components/landing/Founders'
import { toneMap } from '../components/landing/founderTone'
import type { Portrait } from '../components/brand/LiveContours'
import { addFaces, arriveAt, GAP, leaveAt, LOT_RINGS, newPortrait } from '../components/landing/foundersMotion'
import { founders } from '../components/landing/foundersData'
import { appScreens, IosHome, PhoneFrame } from '../components/landing/PhoneScreens'
import { SectionScrubber, type ScrubSection } from '../components/landing/SectionScrubber'
import { gsap, MOTION, ScrollTrigger, useGSAP } from '../lib/motion'
import { startSmoothScroll } from '../lib/smoothScroll'

const APP_STORE_URL = 'https://apps.apple.com/us/app/cultivanetwork/id6754584976'
const stepLabels = ['Home', 'Discover', 'Events']
/** the side scroll panel's index: each section by name; wide and narrow layouts have their own sections */
/** what the travelling lines flow round: the river bends round the page's text, headings and buttons */
const RIVER_AVOID_FOUNDERS = ['[data-scrubber] [role=slider]', '[data-geo] [data-geo-copy]', '[data-founders] [data-founder-copy]', '#get-the-app h2', '#get-the-app h2 + p', '#get-the-app a']
const RIVER_AVOID_THREAD = ['[data-scrubber] [role=slider]', '[data-hero] h1', '[data-hero] [data-hero-fade]', '[data-scene] [data-step]', '[data-scene] ol', '[data-interlude] p']
const SCRUB: ScrubSection[] = [
  { name: 'Start', sel: ['#hero'] },
  { name: 'The app', sel: ['#app-tour', '#app-tour-stacked'] },
  { name: 'Measure a site', sel: ['#interlude'] },
  { name: 'The founders', sel: ['#founders', '#founders-stacked'] },
  { name: 'Get the app', sel: ['#get-the-app'] },
]
/** the measured site in real 3D: three.js, loaded only when the page is idle or the site is near */
const loadSiteScene = () => import('../components/landing/SiteScene3D')
const SiteScene3D = lazy(loadSiteScene)

/** How far behind the scrollbar the free (unpinned) scroll effects follow, in seconds. Pinned scenes never lag:
 *  a pin switches on and off at an exact scroll position, and a lagging animation beside it jumped at both ends. */
const SMOOTH = 1
/** A pinned scene's content arrives moving at the page's own speed and eases to rest, then eases back up to the page's
 *  speed before the pin lets go: no stop dead, no jump. power2 starts (or ends) at a slope of 2 x distance / length, so
 *  a drift of D over 2D of scroll matches the page's speed exactly at the boundary. pinVh: the pin's length in viewport
 *  heights (its end: '+=N%'). Call after the rest of the timeline is built. */
const DRIFT = 0.08
function settleAndRelease(tl: gsap.core.Timeline, targets: string, pinVh: number) {
  const body = tl.duration()
  const d = (2 * DRIFT * body) / (pinVh - 2 * DRIFT)
  gsap.set(targets, { y: `${DRIFT * 100}vh` })
  tl.to(targets, { y: 0, duration: d, ease: 'power2.out' }, 0)
  tl.to(targets, { y: `-${DRIFT * 100}vh`, duration: d, ease: 'power2.in' }, body)
}

function AppStoreButton({ solid = false }: { solid?: boolean }) {
  return (
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={
        solid
          ? 'inline-flex items-center gap-2.5 rounded-full bg-ink px-7 py-3.5 text-[15px] font-medium text-canvas transition hover:opacity-90'
          : 'inline-flex items-center gap-2.5 rounded-full border border-line-strong px-6 py-3.5 text-[15px] text-ink transition hover:border-ink-3'
      }
    >
      <IoLogoApple size={20} />
      Get the iPhone app
    </a>
  )
}

/** a headline line inside a mask (for the rise-in); the padding keeps ascenders and descenders unclipped */
function MaskLine({ children }: { children: React.ReactNode }) {
  return (
    <span className="-my-[0.16em] block overflow-hidden py-[0.16em]">
      <span data-hero-line className="block">
        {children}
      </span>
    </span>
  )
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null)
  // the one contour field behind the founders and the closing section: what the page drives in it (depth drift, swell,
  // and mix: 0 = rooted on the faces, 1 = rooted on the phone), and on (0 while it is hidden, so it isn't drawn)
  // each hand-off has its own route: this one bows out to the right
  const flow = useRef({ x: 0, y: 0, swell: 0, mix: 0, on: 0, pencil: 0, leg: 0, hush: 0, aScale: 0, bScale: 1, bend: 0, s: 0 })
  // the thread (one survey line through the whole page): its first stretch, the hero's rings round the monogram unwinding
  // into a ribbon that coils round the app tour's phone
  // tidy: only the river travels here; a longer, softer light runs down it (glint 2)
  const thread1 = useRef({ x: 0, y: 0, swell: 0, mix: 0, on: 1, pencil: 0, leg: 0, bScale: 1, bend: 0, s: 0, tidy: true, glint: 2, stagger: 0.095 })
  const header = useRef<HTMLElement>(null)

  // Decode the page's pictures while it is idle, so none is decoded in the middle of a scroll frame (otherwise there were long stalls the
  // first time the phone, the pause and the site came into view)
  useEffect(() => {
    const hasIdle = typeof window.requestIdleCallback === 'function'
    const idle = (cb: () => void): number => (hasIdle ? window.requestIdleCallback(cb, { timeout: 2500 }) : window.setTimeout(cb, 1200))
    const id = idle(() => {
      void loadSiteScene()
      const urls = new Set<string>()
      root.current?.querySelectorAll('img').forEach((img) => urls.add(img.currentSrc || img.src))
      for (const u of urls) {
        if (!u) continue
        const im = new Image()
        im.src = u
        im.decode().catch(() => {})
      }
    })
    return () => (hasIdle ? window.cancelIdleCallback(id) : window.clearTimeout(id))
  }, [])

  // smooth, eased scrolling with a mouse or trackpad
  useEffect(() => startSmoothScroll(), [])

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      const q = gsap.utils.selector(root)

      // the header frosts once the page has moved: a trigger ending at 'max' went inactive at the very bottom of the page, so
      // the header turned clear there and the closing section's text showed through it. Now it simply follows the scroll position
      const frost = () => header.current?.classList.toggle('is-scrolled', window.scrollY > 48)
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: frost, onRefresh: frost })
      frost()

      mm.add(MOTION.full, () => {
        // The one load sequence: the ground, the line, the words in the line, then the headline
        gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .from('[data-hero-mark] [data-monogram]', { drawSVG: '0%', duration: 2.6, ease: 'power2.inOut' }, 0.15)
          .from('[data-hero-mark] [data-monogram-words]', { opacity: 0, duration: 1 }, 2.3)
          .from('[data-hero-line]', { yPercent: 115, duration: 1.1, stagger: 0.12 }, 0.45)
          .from('[data-hero-fade]', { y: 16, opacity: 0, duration: 0.9, stagger: 0.08 }, 1.0)

        gsap.to('[data-hero] [data-contours]', {
          yPercent: 14,
          ease: 'none',
          scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: SMOOTH },
        })
        gsap.to('[data-hero-mark]', {
          yPercent: -12,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: SMOOTH },
        })
      })

      // The pause on narrow screens (wide screens use the joined timeline below): a sentence read word by word, a line drawn across
      mm.add(MOTION.mobile, () => {
        gsap.fromTo(
          '[data-interlude-word]',
          { opacity: 0.12 },
          {
            opacity: 1,
            stagger: 0.1,
            ease: 'none',
            scrollTrigger: { trigger: '[data-interlude]', start: 'top 70%', end: 'center 45%', scrub: SMOOTH },
          }
        )
        gsap.fromTo(
          '[data-interlude-line]',
          { drawSVG: '0%' },
          {
            drawSVG: '100%',
            ease: 'none',
            scrollTrigger: { trigger: '[data-interlude]', start: 'top 60%', end: 'bottom 40%', scrub: SMOOTH },
          }
        )
      })

      mm.add(MOTION.full, () => {
        // Closing: the phone comes up out of the lines from further back and
        // turns toward you with its whole screen dull; then, over the rest of the scroll and finishing exactly at the end of the page, the
        // Cultiva icon brightens and rises out of the glass toward you, casting a soft shadow on the screen that spreads and fades as it
        // lifts. The screen clips everything inside it flat, so the lifting icon is a copy laid exactly over the real one (placeIcon)
        const closing = root.current?.querySelector<HTMLElement>('[data-closing]')
        const tilt = root.current?.querySelector<HTMLElement>('[data-closing-tilt]')
        const phone = root.current?.querySelector<HTMLElement>('[data-closing-phone]')
        const appIcon = root.current?.querySelector<HTMLElement>('[data-closing] [data-app-icon]')
        const lift = root.current?.querySelector<HTMLElement>('[data-closing-icon]')
        const liftShadow = root.current?.querySelector<HTMLElement>('[data-closing-icon-shadow]')
        // the whole app tile (icon and its "Cultiva" label) is copied and lifted as one, at the home screen's own sizes, not as far (it rises off the glass rather than floating away)
        const tile = appIcon?.parentElement ?? null
        // where something on the home screen sits on the phone, in the phone's own (untransformed) pixels: its offsets inside the app's
        // 390-point canvas, scaled by the screen's scale (--s), plus the frame's 9 px bezel
        const offsetsOf = (start: HTMLElement) => {
          let x = 0
          let y = 0
          let el: HTMLElement | null = start
          while (el && !el.style.transform.includes('scale(var(--s))')) {
            x += el.offsetLeft
            y += el.offsetTop
            el = el.offsetParent as HTMLElement | null
          }
          return [x, y]
        }
        const placeIcon = () => {
          if (!phone || !appIcon || !tile || !lift || !liftShadow) return
          const screen = appIcon.closest<HTMLElement>('[style*="--s:"]') // PhoneFrame's screen, which holds the scale
          const k = parseFloat(screen ? getComputedStyle(screen).getPropertyValue('--s') : '') || 1
          const [tx, ty] = offsetsOf(tile)
          const [ix, iy] = offsetsOf(appIcon)
          Object.assign(lift.style, {
            left: `${9 + tx * k}px`,
            top: `${9 + ty * k}px`,
            width: `${tile.offsetWidth * k}px`,
            height: `${tile.offsetHeight * k}px`,
            gap: `${6 * k}px`,
            fontSize: `${12 * k}px`,
            fontFamily: getComputedStyle(tile).fontFamily, // the phone's own type, as on the home screen
          })
          Object.assign(liftShadow.style, {
            left: `${9 + ix * k}px`,
            top: `${9 + iy * k}px`,
            width: `${appIcon.offsetWidth * k}px`,
            height: `${appIcon.offsetHeight * k}px`,
          })
        }
        placeIcon()
        const ro = phone ? new ResizeObserver(placeIcon) : null
        if (phone) ro?.observe(phone)
        if (tile) gsap.set(tile, { opacity: 0 }) // the copy stands in for the tile from the start
        const closingLeg = { p: 0 }
        gsap
          .timeline({ scrollTrigger: { trigger: '[data-closing]', start: 'top bottom', end: 'max', scrub: SMOOTH } })
          .fromTo(
            '[data-closing-phone]',
            { rotationY: -38, rotationX: 14, y: 170, z: -160 },
            { rotationY: -20, rotationX: 6, y: 0, z: 0, ease: 'power2.out', duration: 0.6 },
            0
          )
          .to('[data-closing-phone]', { rotationY: -15, rotationX: 4, y: -24, ease: 'none', duration: 0.4 }, 0.6)
          .fromTo('[data-closing-shadow]', { opacity: 0.15, scale: 1.5 }, { opacity: 0.85, scale: 1, ease: 'power2.out', duration: 0.6 }, 0)
          // each of the founders' rings comes loose and slithers down the page, its tail leaving the top, until it coils into the ring around
          // the phone; finished as the phone settles
          .fromTo(
            closingLeg,
            { p: 0 },
            {
              p: 1,
              ease: 'none',
              duration: 0.8,
              immediateRender: false,
              onUpdate: () => {
                // the founders' face lines, run down, carry on into the rings round the phone, as on the test page
                const P = (flow.current as { portrait?: Portrait }).portrait
                if (P?.style === 'calm') leaveAt(closingLeg.p, P, flow.current)
                else Object.assign(flow.current, { leg: 1, aScale: 1, bScale: 1, bend: 0, s: 0, pencil: closingLeg.p, tint: undefined, aRings: undefined, aHide: false, tidy: false, glint: 1, stagger: 0.07 })
              },
            },
            0.02
          )
          // the icon: dull like the rest of the screen, then waking and rising out of the glass, finishing at the end of the page
          .fromTo(
            '[data-closing-icon]',
            { z: 0.9, scale: 1, filter: 'brightness(0.42) saturate(0.6)' },
            { z: 26, scale: 1.03, filter: 'brightness(1) saturate(1)', ease: 'power2.inOut', duration: 0.55 },
            0.45
          )
          .fromTo(
            '[data-closing-icon-shadow]',
            { opacity: 0, scale: 0.94, y: 0 },
            { opacity: 0.7, scale: 1.08, y: 5, ease: 'power2.inOut', duration: 0.55 },
            0.45
          )
          .fromTo('[data-closing-rim]', { opacity: 0 }, { opacity: 0.7, ease: 'power1.out', duration: 0.3 }, 0.7)
        // and it answers the pointer: a gentle tilt toward wherever the pointer is over the section, eased, so it feels held
        const cleanup: (() => void)[] = [() => ro?.disconnect()]
        if (closing && tilt) {
          const ry = gsap.quickTo(tilt, 'rotationY', { duration: 1.1, ease: 'power3.out' })
          const rx = gsap.quickTo(tilt, 'rotationX', { duration: 1.1, ease: 'power3.out' })
          const move = (e: PointerEvent) => {
            const r = closing.getBoundingClientRect()
            ry(((e.clientX - r.left) / r.width - 0.5) * 14)
            rx(-((e.clientY - r.top) / r.height - 0.5) * 9)
          }
          const leave = () => {
            ry(0)
            rx(0)
          }
          closing.addEventListener('pointermove', move)
          closing.addEventListener('pointerleave', leave)
          cleanup.push(() => {
            closing.removeEventListener('pointermove', move)
            closing.removeEventListener('pointerleave', leave)
          })
        }
        return () => {
          cleanup.forEach((f) => f())
          if (tile) gsap.set(tile, { clearProps: 'opacity' })
        }
      })

      // Wide screens: the phone pinned (open the app, then its three main tabs), kept short
      mm.add(MOTION.desktop, () => {
        const screens = q('[data-scene] [data-screen]')
        const steps = q('[data-scene] [data-step]')
        const nodes = q('[data-scene] [data-node]')

        gsap.set(screens.slice(1), { yPercent: 100 })
        gsap.set(steps.slice(1), { autoAlpha: 0, y: 24 })
        gsap.set(nodes.slice(1), { opacity: 0.35 })
        // the app opens from wherever its icon sits on the home screen
        const app = root.current?.querySelector<HTMLElement>('[data-scene] [data-app]')
        const icon = root.current?.querySelector<HTMLElement>('[data-scene] [data-app-icon]')
        if (app && icon) {
          const a = app.getBoundingClientRect()
          const b = icon.getBoundingClientRect()
          const ox = ((b.left + b.width / 2 - a.left) / a.width) * 100
          const oy = ((b.top + b.height / 2 - a.top) / a.height) * 100
          gsap.set(app, { transformOrigin: `${ox}% ${oy}%`, scale: b.width / a.width, autoAlpha: 0, borderRadius: '22%' })
        }

        const tl = gsap.timeline({
          defaults: { ease: 'power2.inOut', duration: 0.6 },
          scrollTrigger: { trigger: '[data-scene]', start: 'top top', end: '+=110%', pin: true, scrub: true },
        })
        // the tap, then the app opens from its icon
        tl.fromTo(
          '[data-scene] [data-tap]',
          { scale: 0.4, opacity: 0.9 },
          { scale: 1.5, opacity: 0, duration: 0.35, ease: 'power1.out' },
          0.05
        )
          .to('[data-scene] [data-app-icon]', { scale: 0.88, duration: 0.12, yoyo: true, repeat: 1 }, 0.05)
          .to('[data-scene] [data-app]', { scale: 1, autoAlpha: 1, borderRadius: '0%', duration: 0.6, ease: 'power3.inOut' }, 0.3)

        for (let i = 1; i < screens.length; i++) {
          const t = 0.5 + i
          tl.to(screens[i - 1], { yPercent: -22, autoAlpha: 0 }, t)
            .to(screens[i], { yPercent: 0 }, t)
            .to(steps[i - 1], { autoAlpha: 0, y: -24, duration: 0.3 }, t)
            .to(steps[i], { autoAlpha: 1, y: 0, duration: 0.4 }, t + 0.3)
            .to(nodes[i], { opacity: 1 }, t)
            .to('[data-scene] [data-rail-fill]', { scaleY: i / (screens.length - 1) }, t)
        }
        tl.to({}, { duration: 0.3 })
        settleAndRelease(tl, '[data-scene] [data-scene-inner]', 1.1)

        // the thread's first stretch: from the top of the page until the tour's phone is pinned, the hero's rings come loose and
        // coil round the phone; they stay round it through the tour, and fade as the page moves on to the pause
        const t1 = thread1.current
        // the legs: 0, the hero's rings to the tour's phone (a bow to the left); 1, the phone's rings into the pause's hairline (an S),
        // where they end in a point (bScale 0). Each stage sets its own leg and route while it plays
        const leg0 = { p: 0 }
        gsap.fromTo(
          leg0,
          { p: 0 },
          {
            p: 1,
            ease: 'none',
            onUpdate: () => Object.assign(t1, { leg: 0, bScale: 1, bend: 0, s: 0, pencil: leg0.p, on: 1 }),
            // eased behind the scroll a little, so the flow is smoother
            scrollTrigger: { trigger: '[data-hero]', start: 'top top', endTrigger: '[data-scene]', end: 'top top', scrub: 0.8 },
          }
        )
        const leg1 = { p: 0 }

        // The field: the aerial photo opens through a widening lens, then the camera tilts and the corners rise
        const acresEl = root.current?.querySelector<HTMLElement>('[data-geo] [data-geo-acres]')
        const perimEl = root.current?.querySelector<HTMLElement>('[data-geo] [data-geo-perimeter]')
        const count = { a: 0, p: 0 }
        const acres = Number(acresEl?.dataset.value ?? 0)
        const perim = Number(perimEl?.dataset.value ?? 0)

        // The pause and the site are one movement. The words light up and the survey line draws; a point leaves the
        // line's end and drops onto the lot in an arc, with only a short comet tail that fades behind it (no long track across
        // the empty screen). Where it lands, the place is drawn the way the page draws: a thin ring of light runs out over the ground in 3D,
        // leaving the district as a survey drawing (hairline building outlines on a faint grid), and the photograph develops in right
        // behind it while the camera dives onto the lot. The pinned scene then carries the same camera on (crane down and orbit) without
        // a cut. The map layer reaches a screen above the section, behind the sentence, and fades out towards its top.
        // the scene's starting state (the measure timeline below takes it from here)
        gsap.set(siteState, { el: 62, line: 0, grade: 0.25, cover: 0.3, fill: 0, walls: 0, scan: -1, sy: 0.735, reveal: 0 })
        const lens = root.current?.querySelector<HTMLElement>('[data-geo] [data-geo-lens]') ?? null
        const dot = root.current?.querySelector<HTMLElement>('[data-interlude-dot]') ?? null
        /** where the point lands: the lot's middle, in % of the map layer (siteState sx, sy) */
        const LAND = { x: 62, y: 73.5 }
        const dropSvg = root.current?.querySelector<SVGSVGElement>('[data-drop]') ?? null
        const tails = Array.from(root.current?.querySelectorAll<SVGPathElement>('[data-drop-tail]') ?? [])
        let dropLen = 1
        const drop = { p: 0 }
        // the point rides the arc; behind it only a short tail (a faint longer one and a bright short one), nothing left on the screen
        const paintDrop = () => {
          if (!dot || !tails[0]) return
          const p = drop.p * 100
          const moving = drop.p > 0.001 && drop.p < 0.999
          tails.forEach((t, i) => gsap.set(t, { drawSVG: `${Math.max(0, p - (i ? 7 : 20))}% ${p}%`, opacity: moving ? 1 : 0 }))
          const pt = tails[0].getPointAtLength(drop.p * dropLen)
          gsap.set(dot, { x: pt.x, y: pt.y })
        }
        // the arc from the line's end (the svg's own corner) to the lot: out along the line, over and down. Re-measured with the page
        const buildDrop = () => {
          if (!lens || !dropSvg || !tails[0]) return
          const l = lens.getBoundingClientRect()
          const o = dropSvg.getBoundingClientRect()
          const dx = l.left + (LAND.x / 100) * l.width - o.left
          const dy = l.top + (LAND.y / 100) * l.height - o.top
          const h = Math.abs(dy)
          const d = `M0 0 C${Math.min(300, h * 0.4)} ${h * 0.05} ${dx + h * 0.35} ${dy - h * 0.6} ${dx} ${dy}`
          tails.forEach((p) => p.setAttribute('d', d))
          dropLen = tails[0].getTotalLength() || 1
          paintDrop()
          // the map layer stays clear above the line and rises in just below it, so the drawing and the ring pass behind the sentence
          // and its line instead of through them
          const lineBox = dropSvg.parentElement?.getBoundingClientRect()
          if (lineBox) lens.style.setProperty('--clear', `${Math.round(lineBox.bottom - l.top + 24)}px`)
        }
        buildDrop()
        ScrollTrigger.addEventListener('refreshInit', buildDrop)
        const join = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: '[data-interlude]',
            start: 'top 70%',
            endTrigger: '[data-geo]',
            end: 'top top',
            // exact, like the pinned scenes: with a lag a fast scroll reached the pinned site before it had arrived
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        // the words light up one after another: a staggered fromTo lost its dim start on the
        // words it had not reached after the page re-measured (invalidateOnRefresh), so those showed fully lit, dropped to dim when their
        // turn came and lit again. Each word's light is now worked out from the timeline's position, every frame, so it can't go stale
        const words = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-interlude-word]') ?? [])
        const lit = { t: 0 }
        const paintWords = () =>
          words.forEach((w, i) => {
            const k = Math.min(1, Math.max(0, (lit.t - i * 0.04) / 0.3))
            w.style.opacity = String(0.12 + 0.88 * k * k * (3 - 2 * k))
          })
        paintWords()
        join
          .fromTo(
            lit,
            { t: 0 },
            { t: 0.3 + 0.04 * Math.max(0, words.length - 1), duration: 0.3 + 0.04 * Math.max(0, words.length - 1), onUpdate: paintWords },
            0
          )
          // the thread, stage 2: the rings round the tour's phone unwind, outer first, and run down as a river into the
          // hairline's left-hand end, where they pour in and end; the hairline then draws on from there to the right,
          // and the point leaves the same end and drops onto the lot
          // the lines' journey has its own, longer stretch of scroll (below), from the moment the tour lets go, so it is not rushed;
          // the line draws once they have arrived
          .fromTo('[data-interlude-line]', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.2, ease: 'power1.inOut' }, 0.22)
          // the soft light travels along with the drawing, at its leading end, and fades as the point leaves
          .fromTo('[data-interlude-glint]', { drawSVG: '0% 0%', opacity: 0 }, { drawSVG: '86% 100%', duration: 0.2, ease: 'power1.inOut' }, 0.22)
          .fromTo('[data-interlude-glint]', { opacity: 0 }, { opacity: 0.55, duration: 0.05, ease: 'none', immediateRender: false }, 0.22)
          .to('[data-interlude-glint]', { opacity: 0, duration: 0.08, ease: 'none' }, 0.44)
          // the point appears at the line's end and drops onto the lot, warming from the line's green to the site's light
          .fromTo(
            '[data-interlude-dot]',
            { opacity: 0, scale: 0.4, svgOrigin: '0 0' },
            { opacity: 1, scale: 1, svgOrigin: '0 0', duration: 0.06, ease: 'back.out(2)' },
            0.43
          )
          .fromTo(drop, { p: 0 }, { p: 1, duration: 0.22, ease: 'power2.in', onUpdate: paintDrop }, 0.49)
          // its glow swells a little as it falls
          .fromTo('[data-dot-glow]', { scale: 1 }, { scale: 1.45, duration: 0.2, svgOrigin: '0 0' }, 0.5)
          // it touches the ground and sinks into it; from that spot the survey ring runs out and the photograph develops behind it
          .to('[data-interlude-dot]', { opacity: 0, scale: 0.3, svgOrigin: '0 0', duration: 0.05, ease: 'power2.in' }, 0.705)
          .fromTo(siteState, { reveal: 0 }, { reveal: 1, duration: 0.5, ease: 'power1.out' }, 0.7)
          // meanwhile the camera dives from high above, through a little haze, onto the lot, turning a little
          .fromTo(siteState, { dist: 3000, az: 95, haze: 0.3 }, { dist: 820, az: 30, haze: 0, duration: 0.5, ease: 'power2.out' }, 0.7)

        // the thread, stage 2: from the moment the tour lets go of its phone (the pause rising into view) until the pause's line
        // is about to draw, the phone's rings unwind and the river runs into the line's left-hand end. Eased behind the scroll a little
        gsap.fromTo(
          leg1,
          { p: 0 },
          {
            p: 1,
            ease: 'none',
            onUpdate: () => {
              if (leg1.p <= 0) return // the stage before this one holds the lines until this one starts
              Object.assign(t1, { leg: 1, bScale: 0, bend: 0, s: 0, pencil: leg1.p, on: leg1.p < 0.999 ? 1 : 0 })
            },
            scrollTrigger: { trigger: '[data-interlude]', start: 'top bottom', end: 'top 45%', scrub: 0.8 },
          }
        )

        // the site in 3D: the timeline only sets the
        // scene's values (siteState) and the scene eases its camera toward them with a slight hand-held drift, so the move reads as a
        // camera, not a scroll bar. It arrives looking straight down at the lot (where the circle opened), cranes down to a low oblique
        // view while orbiting the lot the whole way, and pushes in a little at the end.
        // the words come into focus where they stand: no rise and no
        // drift; they stay put through the scene and leave with the map
        gsap.set('[data-geo] [data-geo-copy] > *', { autoAlpha: 0, filter: 'blur(14px)' })

        const geo = gsap.timeline({
          defaults: { ease: 'power2.inOut' },
          scrollTrigger: { trigger: '[data-geo]', start: 'top top', end: '+=90%', pin: true, scrub: true },
        })
        geo
          .to(
            '[data-geo] [data-geo-copy] > *',
            { autoAlpha: 1, filter: 'blur(0px)', stagger: 0.1, duration: 0.45, ease: 'power2.out', clearProps: 'filter' },
            0
          )
          // the map takes the whole section: the clear band above lets go, and the opening behind the copy comes in with the words
          .fromTo(lens ?? {}, { '--keep': 1 }, { '--keep': 0, duration: 0.25, ease: 'power1.out' }, 0)
          .fromTo('[data-geo-frost]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }, 0)
          .to(siteState, { el: 36, dist: 760, duration: 1.1, ease: 'power2.inOut' }, 0.1)
          // one continuous orbit from the opening to the release
          .to(siteState, { az: -66, duration: 1.95, ease: 'sine.inOut' }, 0.1)
          .to(siteState, { grade: 1, duration: 0.7, ease: 'power1.inOut' }, 0.4)
          // the trace: each corner lights up as the line reaches it (the scene does that)
          .to(siteState, { line: 1, duration: 0.9, ease: 'none' }, 0.4)
          .to(
            count,
            {
              a: acres,
              p: perim,
              duration: 0.9,
              ease: 'none',
              onUpdate: () => {
                if (acresEl) acresEl.textContent = count.a.toFixed(2)
                if (perimEl) perimEl.textContent = Math.round(count.p).toLocaleString('en-US')
              },
            },
            0.4
          )
          // the line closes: the lot lights up, the walls rise, the grid and contours appear and a band of light sweeps the lot
          .to(siteState, { cover: 0, duration: 0.35 }, 1.3)
          .to(siteState, { walls: 1, duration: 0.45, ease: 'power3.out' }, 1.25)
          .to(siteState, { fill: 1, duration: 0.45 }, 1.35)
          .fromTo(siteState, { scan: -0.3 }, { scan: 1.3, duration: 0.5, ease: 'power1.inOut', immediateRender: false }, 1.3)
          // and the camera settles lower and a little closer while it keeps turning
          .to(siteState, { el: 32, dist: 720, sx: 0.66, duration: 0.85, ease: 'sine.inOut' }, 1.2)
          .to({}, { duration: 0.15 })

        // The founders: two full-screen chapters; the photo settles as each is read, then the next takes over
        const chapters = q('[data-founders] [data-founder]')
        const tabs = q('[data-founders] [data-founder-tab]')
        gsap.set(chapters.slice(1), { autoAlpha: 0 })
        gsap.set(tabs, { color: 'var(--ink-4)' })
        gsap.set(tabs[0], { color: 'var(--ink)' })
        const ft = gsap.timeline({
          defaults: { ease: 'power2.inOut' },
          // the faces glide to the scroll, eased
          scrollTrigger: { trigger: '[data-founders]', start: 'top top', end: '+=130%', pin: true, scrub: SMOOTH },
        })
        // the faces share one place: both portraits are matched on the head (same size, same eye line, same centre), so at a
        // change of chapter one founder gives way to the next in the same place (as lit portraits, below)
        // the contour field is rooted on the face: it drifts in depth across the section as you scroll and, at the change of
        // founder, swells outward and settles, as if the new face sent a wave through it
        const field = flow.current
        // the thread, stage 4: as the founders come up, lines rise out of the measured lot, run down as a river and form the
        // rings round the first face, outer ring first. When the section settles they are the ordinary rings round the face (leg 1 at its
        // start), which drift and swell with the chapters
        const lotMark = root.current?.querySelector<HTMLElement>('[data-lot-mark]') ?? null
        // the founders' faces, drawn by the field's own lines (LiveContours, drive.portrait), made here because the strands from the
        // map draw the first face on as they arrive, and the two must stay in sync
        // (the faces' motion is shared with the test page, /lab/founders: foundersMotion.ts)
        // (the test page's faces, 'calm': made of lines lit by the photo, flowing in, sculpted from one founder to the next)
        const P = newPortrait('calm')
        Object.assign(field, { portrait: P })
        Promise.all(founders.map((f) => toneMap(f.portrait)))
          .then((m) => (P.maps = m))
          .catch(() => {})
        const lotLeg = { p: 0 }
        // the lines do not sprout from a point: they start as survey rings on the lot itself, small enough to sit on it, in its sand
        // colour, and unwind into the stream like every other hand-off on the page
        // (LOT_RINGS, with aRings 6: the six inner rings, well inside the lot so they don't seep out of it, and close together, so the
        // stretch to the founders reads as one ribbon)
        Object.assign(field, { leg: 0, aScale: LOT_RINGS, aRings: 6, aHide: true, pencil: 0, tint: [226, 186, 124], tidy: true })
        gsap.fromTo(
          lotLeg,
          { p: 0 },
          {
            p: 1,
            ease: 'none',
            onUpdate: () => {
              if (lotMark) Object.assign(lotMark.style, { left: `${siteState.sx * 100}%`, top: `${siteState.sy * 100}%` })
              // over the map the lines are drawn by the map in its own colour; the field's grey line is hidden there and shows below it
              siteState.lines = lotLeg.p < 0.999 ? 1 : 0
              const lensEl = root.current?.querySelector<HTMLElement>('[data-geo-lens]')
              const fieldEl = root.current?.querySelector<HTMLElement>('[data-flow-field]')
              if (lensEl && fieldEl) {
                const lb = lensEl.getBoundingClientRect().bottom
                fieldEl.style.setProperty('--map-end', lotLeg.p < 0.999 ? `${Math.round(lb)}px` : '-200px')
              }
              // the lines leave the lot in its own sand colour, and become the field's grey as they ring the face
              // (one motion: the strands run straight to the face, gathering to a point there rather than forming rings,
              // and as they arrive the face is drawn on, its top first, so the lines from the map are the lines that draw the face)
              // (the strands, the lot's rings and the face's arches are all drawn by the portrait: arrive runs them)
              arriveAt(lotLeg.p, P, field)
            },
            // the rings show on the lot first, then unwind
            scrollTrigger: { trigger: '[data-founders]', start: 'top 88%', end: 'top top', scrub: true },
          }
        )
        gsap.fromTo(
          '[data-flow-field]',
          { autoAlpha: 0 },
          {
            autoAlpha: 0.6,
            ease: 'none',
            scrollTrigger: {
              trigger: '[data-founders]',
              // fully in before the lot's rings start to unwind, so they are first seen whole, on the lot
              start: 'top 150%',
              end: 'top 118%',
              scrub: true,
              onUpdate: (self) => (field.on = self.progress > 0.001 ? 1 : 0),
              onLeaveBack: () => (field.on = 0),
            },
          }
        )
        // the faces drawn by the field's own rings: the drift, the chrome sheen, the change of founder and the last face undrawn
        addFaces(ft, P, field, chapters.length)
        chapters.forEach((ch, i) => {
          const img = ch.querySelector('[data-founder-img]')
          if (img) ft.fromTo(img, { scale: 1.14 }, { scale: 1.0, ease: 'none', duration: GAP }, i * GAP)
          else ft.to({}, { duration: GAP }, i * GAP) // keeps each chapter's length with no aerial to zoom
          if (i === 0) return
          const at = i * GAP // each chapter holds a while once its face has developed, so every face gets its time on screen
          ft.to(chapters[i - 1].querySelectorAll('[data-founder-copy]'), { y: -40, autoAlpha: 0, duration: 0.3 }, at - 0.15)
            .to(ch, { autoAlpha: 1, duration: 0.45 }, at - 0.2)
          ft.from(ch.querySelectorAll('[data-founder-copy] > *'), { y: 30, autoAlpha: 0, stagger: 0.04, duration: 0.3 }, at + 0.05)
            .to(tabs[i - 1], { color: 'var(--ink-4)', duration: 0.2 }, at)
            .to(tabs[i], { color: 'var(--ink)', duration: 0.2 }, at)
        })

        // (leaving: the last face undrawn, in addFaces)
        settleAndRelease(ft, '[data-founders] [data-founder-copy]', 1.3)

        // pinned scenes measure the page in the order they were made: keep it the page's order
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
        return () => ScrollTrigger.removeEventListener('refreshInit', buildDrop)
      })

      // Narrow screens: no pinning; the field tilts as it passes
      mm.add(MOTION.mobile, () => {
        q('[data-stack-step]').forEach((el) => {
          gsap.from(el, {
            opacity: 0,
            y: 28,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 82%', toggleActions: 'play none none reverse' },
          })
        })
        // the site: the camera cranes down and turns as it passes (the scene shows the finished trace)
        gsap.fromTo(
          siteState,
          { az: 24, el: 80, dist: 1150 },
          {
            az: -40,
            el: 38,
            dist: 780,
            ease: 'none',
            scrollTrigger: { trigger: '[data-geo]', start: 'top 85%', end: 'bottom 60%', scrub: SMOOTH },
          }
        )
      })

      return () => mm.revert()
    },
    { scope: root }
  )

  return (
    <div ref={root} className="grain min-h-screen bg-canvas text-ink">
      <SectionScrubber sections={SCRUB} />
      {/* Header */}
      <header
        ref={header}
        className="glass-bar pc-fit fixed inset-x-0 top-0 z-50 border-b"
      >
        {/* the same glass bar as the foot of the page, close to the window's edges, slim */}
        <div className="flex h-14 items-center justify-between px-5 md:h-16 md:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="Cultiva Network home">
            <Monogram className="h-8 w-auto" weight={24} />
            <span className="font-display text-xl font-light">Cultiva Network</span>
          </Link>
          <nav className="flex items-center gap-2 text-[15px]" aria-label="Account">
            <Link to="/signin" className="rounded-full px-4 py-2 text-ink-2 transition hover:text-ink">
              Sign in
            </Link>
            <Link to="/signup" className="rounded-full bg-ink px-5 py-2 font-medium text-canvas transition hover:opacity-90">
              Join
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* the thread's first stretch, wide screens with motion: the hero's rings, rooted on the monogram, come loose as you
            scroll and run down as a ribbon to the app tour's phone, where they coil round it (the same rules as the founders' ribbon: the
            outer rings leave first, the inner rings form first, no line crosses another). Fixed behind the hero and the tour */}
        <div data-thread-1 data-line-field aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden motion-safe:lg:block">
          <LiveContours
            className="block h-full w-full text-ink-4"
            rings={10}
            step={52}
            centerOn={['#hero-mark', '#app-phone > div', '[data-line-start]']}
            avoid={RIVER_AVOID_THREAD}
            parallax={60}
            drive={thread1.current}
          />
        </div>
        {/* Hero */}
        {/* the full window high, its content centred below the top bar */}
        <section id="hero" data-hero className="relative flex min-h-svh items-center">
          {/* the lines move with the pointer like water and drift on their own, and flow on past the hero into the app section, fading out
              there */}
          <div
            data-contours
            className="pointer-events-none absolute inset-x-0 top-0 h-[170%] [mask-image:linear-gradient(to_bottom,#000_50%,transparent_96%)] motion-safe:lg:hidden"
          >
            <LiveContours className="block h-full w-full text-ink-4" frame={1 / 1.7} />
          </div>
          <div className="relative mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-6 pt-28 pb-20 md:px-12 lg:grid-cols-12 lg:pt-16 lg:pb-0">
            <div className="@container lg:col-span-7">
              <h1 className="font-display text-[clamp(3.2rem,13cqi,8.25rem)] leading-[0.96] font-light">
                <MaskLine>Every trade,</MaskLine>
                <MaskLine>one network.</MaskLine>
              </h1>
              <p data-hero-fade className="mt-8 max-w-[46ch] text-lg leading-relaxed text-ink-2 md:text-xl">
                Cultiva is the professional network for the businesses that keep a region running: contractors, growers, mechanics,
                caterers, clinics, venues and everyone in between. Profiles, a marketplace, events and site maps, in one place.
              </p>
              <div data-hero-fade className="mt-10 flex flex-wrap items-center gap-3">
                <Link
                  to="/signup"
                  className="rounded-full bg-ink px-7 py-3.5 text-[15px] font-medium text-canvas transition hover:opacity-90"
                >
                  Join Cultiva
                </Link>
                <AppStoreButton />
              </div>
            </div>
            {/* the mark at the content's right edge, so the text and the mark sit evenly in the page; the rings are rooted on the
                mark itself, at its middle (data-root-y) */}
            <div data-hero-mark className="hidden justify-end lg:col-span-5 lg:flex">
              <div id="hero-mark" data-root-y="0.5">
                <Monogram words className="mark-shadow h-[min(62vh,540px)] w-auto" />
              </div>
            </div>
          </div>
        </section>

        {/* The app, pinned (wide screens with motion) */}
        <section
          id="app-tour"
          data-scene
          className="relative hidden h-svh items-center overflow-hidden pt-20 motion-safe:lg:flex"
          aria-label="The Cultiva app"
        >
          <div
            data-scene-inner
            className="relative mx-auto grid h-[min(calc(100svh-5rem),960px)] w-full max-w-7xl grid-cols-12 items-center px-12"
          >
            <div className="col-span-6 flex h-[48vh] gap-10">
              <ol className="relative flex flex-col justify-between py-1" aria-label="Sections">
                <span className="absolute left-[5px] top-2 bottom-2 w-px bg-line" aria-hidden />
                <span data-rail-fill className="absolute left-[5px] top-2 bottom-2 w-px origin-top scale-y-0 bg-primary" aria-hidden />
                {stepLabels.map((label) => (
                  <li key={label} data-node className="relative flex items-center gap-3 text-sm text-ink-2">
                    <span className="h-[11px] w-[11px] rounded-full border-2 border-primary bg-canvas" aria-hidden />
                    {label}
                  </li>
                ))}
              </ol>
              <div className="relative flex-1">
                {appScreens.map((s) => (
                  <div key={s.key} id={`app-step-${s.key}`} data-step className="absolute inset-x-0 top-1/2 -translate-y-1/2">
                    <h2 className="font-display text-[clamp(2.4rem,3.6vw,3.6rem)] leading-[1.02] font-light text-balance">{s.title}</h2>
                    <p className="mt-5 max-w-[40ch] text-lg leading-relaxed text-ink-2">{s.text}</p>
                  </div>
                ))}
              </div>
            </div>
            <div id="app-phone" className="col-span-6 flex justify-end pr-[4%]">
              <PhoneFrame>
                <IosHome />
                <div data-app className="absolute inset-0 overflow-hidden bg-black">
                  {appScreens.map((s) => (
                    <div key={s.key} data-screen className="absolute inset-0 bg-black">
                      <s.Screen />
                    </div>
                  ))}
                </div>
              </PhoneFrame>
            </div>
          </div>
        </section>

        {/* The app, stacked (narrow screens, or reduced motion) */}
        <section id="app-tour-stacked" className="px-6 py-20 motion-safe:lg:hidden md:px-12 md:py-24" aria-label="The Cultiva app, tab by tab">
          {/* on phones each tab shows the top of its screen, the part that tells the story, fading out below, instead of a whole
              phone a screen tall, so the page is quicker to scroll */}
          <div className="mx-auto max-w-5xl space-y-16 md:space-y-28">
            {appScreens.map((s) => (
              <div key={s.key} id={`app-stacked-${s.key}`} data-stack-step className="grid items-center gap-8 md:grid-cols-2 md:gap-10">
                <div>
                  <h2 className="font-display text-4xl leading-[1.05] font-light text-balance md:text-5xl">{s.title}</h2>
                  <p className="mt-4 max-w-[40ch] text-lg leading-relaxed text-ink-2">{s.text}</p>
                </div>
                <div className="flex justify-center max-md:h-[min(340px,86vw)] max-md:overflow-hidden max-md:[mask-image:linear-gradient(to_bottom,#000_62%,transparent)]">
                  <PhoneFrame className="max-md:w-[min(260px,68vw)]!">
                    <div className="absolute inset-0 bg-black">
                      <s.Screen />
                    </div>
                  </PhoneFrame>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interlude: from the screen to the land, a separation between the two scroll scenes */}
        <section
          id="interlude"
          data-interlude
          className="relative z-10 px-6 py-24 md:px-12 md:py-48 lg:pb-20"
          aria-label="From the app to the job site"
        >
          {/* live lines, reacting to the pointer and moving on their own: they spill up
              into the app section above and fade out at both ends */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[230%] opacity-60 [mask-image:linear-gradient(to_bottom,transparent_0%,#000_45%,#000_70%,transparent_100%)] motion-safe:lg:hidden">
            <LiveContours className="block h-full w-full text-ink-4" cx={380} cy={520} rings={10} frame={1 / 2.3} anchor="bottom" />
          </div>
          <div className="relative mx-auto max-w-7xl">
            <p className="font-display max-w-[18ch] text-[clamp(2.6rem,6.4vw,6rem)] leading-[1.02] font-light text-balance">
              {'Then it goes where the work is: out on site.'.split(' ').map((w, i) => (
                <span key={i} data-interlude-word className="inline-block pr-[0.24em]">
                  {w}
                </span>
              ))}
            </p>
            {/* the survey line: close under the sentence, a fine ink hairline of even width that gathers light
                toward its end, and the point and its glow drawn as one SVG mark on the same centre, exactly at the line's end */}
            <div className="relative mt-7 w-full">
              {/* where the thread pours into the line (one way across, left to right: the lines come into its left-hand
                  end, it draws to the right, and the point drops from its right-hand end) */}
              <span data-line-start aria-hidden className="pointer-events-none absolute left-0 top-1/2 h-px w-px" />
              <svg viewBox="0 0 1200 24" className="block h-auto w-full overflow-visible" aria-hidden fill="none">
                <defs>
                  <linearGradient id="interlude-ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1200" y2="0">
                    <stop offset="0" stopColor="var(--ink)" stopOpacity="0.22" />
                    <stop offset="0.5" stopColor="var(--ink)" stopOpacity="0.42" />
                    <stop offset="1" stopColor="var(--ink)" stopOpacity="0.6" />
                  </linearGradient>
                </defs>
                {/* a hairline like the page's survey lines, with the
                    same soft light travelling along it as it draws (data-interlude-glint), instead of a bright gradient and a heavy tail */}
                <path
                  data-interlude-line
                  d="M0 12 C200 12 260 5 420 6 S700 19 860 17.5 S1080 12 1200 12"
                  stroke="url(#interlude-ink)"
                  strokeWidth="0.9"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                />
                <path
                  data-interlude-glint
                  d="M0 12 C200 12 260 5 420 6 S700 19 860 17.5 S1080 12 1200 12"
                  stroke="var(--ink)"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                  opacity="0"
                  style={{ filter: 'blur(1.5px)' }}
                />
              </svg>
              {/* the point that drops onto the lot, with a short tail; its origin is the line's end */}
              <svg
                data-drop
                className="pointer-events-none absolute left-full top-1/2 z-10 h-px w-px overflow-visible"
                aria-hidden
                fill="none"
              >
                <defs>
                  <radialGradient id="drop-glow">
                    <stop offset="0" stopColor="var(--ink)" stopOpacity="0.5" />
                    <stop offset="0.4" stopColor="var(--ink)" stopOpacity="0.14" />
                    <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
                  </radialGradient>
                </defs>
                {/* the drop in the same style: the line's hairline carries on down, with a short soft light at its head and a
                    small point of light, no heavy glowing tail */}
                <path data-drop-tail stroke="var(--ink)" strokeOpacity="0.6" strokeWidth="0.9" strokeLinecap="round" opacity="0" />
                <path
                  data-drop-tail
                  stroke="var(--ink)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0"
                  style={{ filter: 'blur(1.5px)' }}
                />
                <g data-interlude-dot opacity="0">
                  <circle data-dot-glow r="8" fill="url(#drop-glow)" />
                  <circle r="1.8" fill="var(--ink)" />
                </g>
              </svg>
            </div>
          </div>
        </section>

        {/* The site: real imagery, real coordinates, in 3D */}
        <section id="measure" data-geo className="relative overflow-hidden lg:h-svh lg:overflow-visible" aria-label="Measure a site">
          {/* wide screens with motion: the map layer reaches a screen above the section, up behind the sentence, and fades out towards
              its top (.geo-rise), so the map can rise under the words as the camera dives */}
          <div
            data-geo-lens
            className="geo-lens geo-rise relative h-[60svh] md:h-[72svh] lg:absolute lg:inset-x-0 lg:top-0 lg:bottom-0 lg:h-auto motion-safe:lg:top-[-100vh]"
          >
            <Suspense fallback={null}>
              <SiteScene3D className="h-full w-full" />
            </Suspense>
            {/* where the measured lot sits (the thread, stage 4: the lines that ring the founders' faces rise out of it); the page keeps it on
                the lot's middle as the camera moves */}
            <span data-lot-mark aria-hidden className="pointer-events-none absolute h-px w-px" style={{ left: '62%', top: '62%' }} />
            {/* without motion, a gradient keeps the copy readable (with motion a frosted strip sits behind the copy instead) */}
            <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[52%] bg-gradient-to-r from-canvas via-canvas/80 to-transparent motion-reduce:lg:block" />
          </div>
          <div className="relative mx-auto flex h-full max-w-7xl items-center px-6 py-14 md:px-12 lg:py-0">
            <div className="relative max-w-md">
              <div data-geo-frost aria-hidden className="geo-frost pointer-events-none absolute -inset-x-16 -inset-y-14 rounded-[40px]" />
              <div id="measure-copy" data-geo-copy className="relative max-w-md">
                <h2 className="font-display text-[clamp(2.6rem,4vw,4rem)] leading-[1.02] font-light text-balance">
                  Measure any site from your phone.
                </h2>
                <p className="mt-5 text-lg leading-relaxed text-ink-2">
                  Tap the corners of a lot, a roof, a yard or a field on the map. Cultiva works out the area and perimeter, saves it with
                  your notes, and lets you send it to anyone on the network.
                </p>
                <div className="mt-8">
                  <FieldReadout />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Founders */}
        {/* one contour field behind the founders and the closing section: the site's own topographic lines, rooted on the
            faces while the founders are on screen (drifting in depth, swelling when the founder changes), then, as you scroll on, the same
            rings travel down and settle on the phone, so the founders' lines turn into the closing section's. Fixed behind both sections,
            shown from the founders on (wide screens with motion) */}
        <div data-flow-field data-line-field aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden opacity-0 motion-safe:lg:block">
          <LiveContours
            className="block h-full w-full text-ink-4"
            rings={10}
            step={52}
            centerOn={['[data-lot-mark]', '[data-founder-faces]', '[data-closing-phone]']}
            avoid={RIVER_AVOID_FOUNDERS}
            parallax={60}
            drive={flow.current}
          />
        </div>
        <section
          id="founders"
          data-founders
          // no rule above, so the map and the founders don't meet at a hard line; the map fades out into the page instead
          className="relative hidden h-svh overflow-hidden motion-safe:lg:block"
          aria-label="The founders"
        >
          {founders.map((f) => (
            <FounderChapter key={f.key} f={f} portrait={false} aerial={false} />
          ))}
          <FounderFaces list={founders} />
          <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex max-w-7xl items-start justify-between px-12 pt-28">
            <h2 className="font-display text-3xl font-light text-ink">The people behind Cultiva</h2>
            <ol className="space-y-2 text-right text-sm" aria-hidden>
              {founders.map((f) => (
                <li key={f.key} data-founder-tab className="text-ink-3">
                  {f.name}
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section
          id="founders-stacked"
          className="relative overflow-hidden border-t border-line motion-safe:lg:hidden"
          aria-label="The founders, one by one"
        >
          <div className="pointer-events-none absolute inset-0 opacity-60">
            <LiveContours className="block h-full w-full text-ink-4" cx={900} cy={300} rings={14} />
          </div>
          <h2 className="font-display relative px-6 pt-20 pb-2 text-4xl font-light md:px-12">The people behind Cultiva</h2>
          {founders.map((f) => (
            <FounderChapter key={f.key} f={f} stacked aerial={false} />
          ))}
        </section>

        {/* Closing */}
        {/* no rule above this one: the founders' aerial fades out into the page and these lines rise up into it, so the two sections
            meet without a seam; more room above this section, so the founders' last lines have space before the next headline */}
        <section id="get-the-app" data-closing className="relative overflow-x-clip px-6 pb-20 pt-28 md:px-12 md:pb-28 md:pt-64 lg:pb-12">
          {/* small screens and reduced motion: this section's own lines (wide screens share the one field above, data-flow-field) */}
          <div className="pointer-events-none absolute inset-0 opacity-60 motion-safe:lg:hidden [mask-image:linear-gradient(to_bottom,transparent_0%,#000_28%,#000_85%,transparent_100%)]">
            <LiveContours className="block h-full w-full text-ink-4" rings={10} step={52} cx={880} cy={420} />
          </div>
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 md:gap-16 lg:grid-cols-12">
            <div className="@container lg:col-span-6">
              <h2 className="font-display text-[clamp(2.6rem,10cqi,5.25rem)] leading-[0.98] font-light text-balance">
                Your network, in your pocket.
              </h2>
              <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-ink-2">
                Cultiva on iPhone keeps your feed, your listings and your saved sites with you between jobs. Sign in on the web and
                everything is already there.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <AppStoreButton solid />
                <Link
                  to="/signup"
                  className="rounded-full border border-line-strong px-7 py-3.5 text-[15px] text-ink transition hover:border-ink-3"
                >
                  Create an account on the web
                </Link>
              </div>
            </div>
            <div className="relative flex justify-center [perspective:1400px] lg:col-span-6">
              {/* a soft contact shadow under the phone: wide and faint while it is far, tight and darker as it settles */}
              <div
                data-closing-shadow
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-[calc(100%-28px)] h-12 w-[260px] -translate-x-1/2 rounded-[50%] bg-black/70 blur-2xl"
              />
              {/* the phone as an object: a body with depth behind the screen, a polished bevel and glass */}
              <div data-closing-tilt className="[transform-style:preserve-3d]">
                <div
                  data-closing-phone
                  className="relative [transform-style:preserve-3d]"
                  style={{ transform: 'rotateY(-15deg) rotateX(4deg)' }}
                >
                  <PhoneBody />
                  <PhoneFrame className="max-md:w-[min(240px,62vw)]! md:w-[min(300px,calc((100svh-280px)*0.4737))]!">
                    <IosHome />
                  </PhoneFrame>
                  <PhoneGlass />
                  {/* the whole screen dull: only the Cultiva icon wakes */}
                  <div
                    data-closing-dim
                    aria-hidden
                    className="pointer-events-none absolute inset-[9px] rounded-[38px] bg-black/60 [transform:translateZ(0.8px)]"
                  />
                  {/* the icon's shadow on the glass, and the icon itself rising out of it (placed over the real icon by placeIcon) */}
                  <div
                    data-closing-icon-shadow
                    aria-hidden
                    className="pointer-events-none absolute rounded-[22%] bg-black opacity-0 blur-[10px] [transform:translateZ(0.85px)]"
                  />
                  <div
                    data-closing-icon
                    aria-hidden
                    className="pointer-events-none absolute flex flex-col items-center [transform:translateZ(0.9px)]"
                  >
                    <img
                      src="/images/landing/app-icon.png"
                      alt=""
                      className="aspect-square w-full rounded-[22%] shadow-[0_6px_16px_rgba(0,0,0,0.4)]"
                    />
                    <span className="leading-none text-white">Cultiva</span>
                  </div>
                  {/* where it settles: a warm light resting on the rim, and a faint halo on the page around it */}
                  <div
                    data-closing-rim
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-[46px] opacity-0 shadow-[inset_0_0_0_1px_rgba(255,241,220,0.22),inset_0_1px_0_0_rgba(255,241,220,0.35),0_0_80px_-10px_rgba(255,236,200,0.16)] [transform:translateZ(1px)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* the foot of the page: a blurred bar close to the edges, slim, the same glass bar as the top */}
      <footer className="glass-bar relative z-10 border-t px-5 py-4 md:px-8">
        <div className="flex flex-col gap-3 text-sm text-ink-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <Monogram className="h-6 w-auto" weight={26} />
            <span>© {new Date().getFullYear()} Cultiva Network</span>
          </div>
          <nav className="flex gap-6" aria-label="Legal">
            <LegalLink doc="privacy" className="transition hover:text-ink">
              Privacy Policy
            </LegalLink>
            <LegalLink doc="terms" className="transition hover:text-ink">
              Terms of Service
            </LegalLink>
          </nav>
        </div>
      </footer>
    </div>
  )
}
