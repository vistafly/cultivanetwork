import { useEffect, useRef } from 'react'

// The hero's contour lines, alive: the pointer moves them in a smooth, water-like way, and at rest a subtle, slow animation gradually
// changes the wave. The same rings as <Contours>, drawn on a
// canvas:
//  - at rest they breathe: each ring's wobble drifts slowly, so the pattern changes over about 20 seconds;
//  - the pointer bends them: a soft bulge away from it, and the lines drift a little along with its movement (no ripples).
// Settling smoothly when the pointer goes still, and staying steady while the page scrolls:
//  - the pull and the ripples follow damped springs driven by time, and the pull's target fades out gradually after the pointer stops
//    (no step anywhere), so the lines glide back to their resting shape;
//  - a pointer event with the pointer where it already was on screen (the browser sends one after scrolling, to update hovers) is not
//    movement: it no longer reads as a jump that grew with the distance scrolled;
//  - while the page scrolls and nothing is interacting, the lines are not redrawn (the drift is slow; the layer just moves), and the shape
//    maths is precomputed (sines of the point angles), so the hero scrolls as lightly as the rest of the page.
// Smoothing: the lines flow with the pointer instead of jittering:
//  - each ring is a smooth curve through 288 points (it was 96 straight pieces, ~60 px long on the big rings, whose corners crawled
//    where the pointer bent them);
//  - the ripples' strength follows the eased pointer's speed frame by frame (it used to jump on every pointer event), and the ripples
//    are longer and slower, the pointer's easing softer, so the water reads as one fluid motion.
// Rooting and depth (the founders' field): optionally the rings are rooted on an element (centerOn: the face), measured live and
// without the wander, and they have depth: the outer rings shift further than the inner ones, against the pointer and with a value the
// page drives (drive: x / y in px and a swell that breathes the rings outward), so the field reads as layers behind the head.
// It runs only while the hero is on screen and the tab is visible. On touch screens the lines are drawn once and drift on the GPU
// (.contour-drift); with reduced motion they stay still.

interface Props {
  className?: string
  rings?: number
  /** the rings' frame: the same coordinates as <Contours> (1200 x 900, scaled to cover) */
  cx?: number
  cy?: number
  step?: number
  /** the share of the canvas's height the rings' frame covers: under 1, the canvas runs past its section and the rings with it,
   *  so the lines span out of their container */
  frame?: number
  /** which end of the canvas the rings' frame sits at: 'top' (the canvas runs on below) or 'bottom' (the canvas runs up above) */
  anchor?: 'top' | 'bottom'
  /** a CSS selector: the rings are centred on this element (its middle, a little above for a face) instead of cx / cy. Two selectors:
   *  the rings travel between the two, by drive.mix (0 = the first, 1 = the second) */
  centerOn?: string | string[]
  /** the page's blocks the travelling lines flow round (selectors) */
  avoid?: string[]
  /** while drive.tint is set, a copy of the lines on a colour-dodge layer, so over the map they bring back the colour of
   *  the photograph under them, and over the plain page they leave only the normal line */
  reveal?: boolean
  /** how far (px) the outermost ring moves against the pointer; inner rings move less (depth) */
  parallax?: number
  /** values the page animates (read every frame): x / y shift the rings by depth, swell (0 = none) breathes them outward */
  drive?: { x: number; y: number; swell: number; fall?: number; mix?: number; on?: number; pencil?: number; leg?: number; hush?: number; tidy?: boolean; glint?: number; stagger?: number; tint?: [number, number, number]; aRings?: number; aHide?: boolean; morph?: Morph; portrait?: Portrait; aScale?: number; bScale?: number; bend?: number; s?: number; spread?: number }
}

/** the founders' faces drawn by the field's own rings, so the background lines and the face animation are one. maps: each face over its portrait plate (800 x 1000, row by row, per pixel its light and how much of the person is there, 0 to 1); box: the
 *  portrait (a selector); face: which face (fractions blend one into the next); rise: the rings closing up round the head between the
 *  field's own (0 = only the field's own); weight: how much the rings swell where the face catches the light (0 = none, 1 = the face) */
export type Portrait = {
  maps: Float32Array[]
  box: string
  face: number
  rise: number
  weight: number
  /** the face's own lines lighting up: a band of the lines brightens while the rest dim, at y (a part of the way down the face,
   *  0 the brow to 1 the chin), on (0 to 1) its strength */
  light?: { y: number; on: number }
  /** the face undrawn on the way out, 0 to 1: its lines part at the top and draw back down both sides, the top of the face
   *  first, towards the section below */
  undraw?: number
  /** the strands arriving from the map, 0 to 1 (1, or left out: arrived): they leave the lot's rings, land on the
   *  arches just over the head and the arches draw on from there; lotScale: the size of the rings on the lot (as the field's aScale) */
  arrive?: number
  lotScale?: number
  /** the face's features the chrome sheen runs along, so the lines light up the right parts of the face and it reads like a monogram:
   *  per face, lines over the portrait's 800 x 1000 (x, y pairs, in the direction the sheen travels), each with
   *  its turn in the sheen's order (0 first) and how far either side of it the lines catch it (px, 800 x 1000) */
  guides?: { pts: number[]; order: number; width?: number }[][]
  /** how the lines arrive and leave: 'crown' (each drawn out from the top of the head down both sides, undrawn
   *  the same way) or 'trace' (each drawn end to end by a lit tip, from the left shoulder over the head to the right, and taken away the
   *  same way round, so the lines flow out at the right shoulder) or 'stream' (every line comes in from the lot, the lines
   *  together one ribbon, and runs on round its own arch from the left shoulder over the head, so the lines coming in draw the face; they
   *  leave as traced) */
  style?: 'crown' | 'trace' | 'stream' | 'pen' | 'calm'
  /** the pen drawing (style 'pen'): per face, its strokes over the portrait's 800 x 1000 in the order
   *  drawn; face: whose drawing; lead: the line from the lot to where the pen starts (0 to 1: out, then taken up into the pen); draw: how
   *  much of the drawing the pen has drawn; erase: how much it has taken back, from its start (0 to 1 each) */
  pen?: { paths: { k: string; pts: number[] }[][]; face: number; lead: number; draw: number; erase: number }
  /** style 'pen': how much of the face's own fine lines show behind the drawing (0 to 1) */
  fill?: number
  /** style 'calm', leaving: the lines that ran down from the face settle into the rings round the next place (0 to 1; the page
   *  moves the rings' middle there with the field's mix and lowers rise, so the arches open into those rings) */
  land?: number
}

// the guides' reach over a portrait, worked out once per face: for every 4 x 4 px cell of the 800 x 1000 portrait, the guide
// nearest it (its order), how far along that guide (px of the 800 x 1000), the guide's length (px) and how strongly the lines there catch
// the sheen (0 to 1)
const GUIDE_CELL = 4
const GUIDE_W = 800 / GUIDE_CELL
const GUIDE_H = 1000 / GUIDE_CELL
type GuideField = { order: Uint8Array; u: Float32Array; len: Float32Array; m: Float32Array }
const guideFields = new WeakMap<object, GuideField>()
const guideField = (list: NonNullable<Portrait['guides']>[number]): GuideField => {
  const known = guideFields.get(list)
  if (known) return known
  const order = new Uint8Array(GUIDE_W * GUIDE_H)
  const u = new Float32Array(GUIDE_W * GUIDE_H)
  const len = new Float32Array(GUIDE_W * GUIDE_H)
  const m = new Float32Array(GUIDE_W * GUIDE_H)
  const lines = list.map((g) => {
    const cum = [0]
    for (let i = 2; i < g.pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(g.pts[i] - g.pts[i - 2], g.pts[i + 1] - g.pts[i - 1]))
    return { p: g.pts, cum, total: Math.max(1, cum[cum.length - 1]), order: g.order, width: g.width ?? 20 }
  })
  for (let cy = 0; cy < GUIDE_H; cy++) {
    for (let cx = 0; cx < GUIDE_W; cx++) {
      const x = cx * GUIDE_CELL + GUIDE_CELL / 2
      const y = cy * GUIDE_CELL + GUIDE_CELL / 2
      let best = Infinity
      let bo = 0
      let bu = 0
      let bl = 0
      for (const L of lines) {
        for (let s = 0; s + 3 < L.p.length; s += 2) {
          const ax = L.p[s]
          const ay = L.p[s + 1]
          const vx = L.p[s + 2] - ax
          const vy = L.p[s + 3] - ay
          const vv = vx * vx + vy * vy || 1
          const k = Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / vv))
          const d = Math.hypot(x - ax - vx * k, y - ay - vy * k) / L.width
          if (d < best) {
            best = d
            bo = L.order
            bu = L.cum[s / 2] + k * Math.sqrt(vv)
            bl = L.total
          }
        }
      }
      const i = cy * GUIDE_W + cx
      const g = Math.exp(-best * best)
      if (g < 0.02) continue
      order[i] = bo
      u[i] = bu
      len[i] = bl
      m[i] = g
    }
  }
  const f = { order, u, len, m }
  guideFields.set(list, f)
  return f
}

// the face's form, so the lines shift as if molded into the face: per face, its light times
// how much of the person is there, at half the portrait's size (400 x 500) and softly blurred, so a line bent by it rides smoothly over the
// brow, the nose and the cheekbones like a contour over a relief; worked out once per face
const RELIEF_W = 400
const RELIEF_H = 500
const RELIEF_BLUR = 5 // the blur's reach (px of the 400 x 500), three passes
const NEAR_BLUR = 14 // how near the person, a broader blur of the cut-out, so the roots sway more the further they are from it
const reliefs = new WeakMap<Float32Array, Float32Array>()
const nears = new WeakMap<Float32Array, Float32Array>()
const reliefOf = (map: Float32Array, near = false): Float32Array => {
  const known = (near ? nears : reliefs).get(map)
  if (known) return known
  let a = new Float32Array(RELIEF_W * RELIEF_H)
  for (let y = 0; y < RELIEF_H; y++) {
    for (let x = 0; x < RELIEF_W; x++) {
      let s = 0
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((2 * y + dy) * 800 + 2 * x + dx) * 2
          s += near ? map[i + 1] : map[i] * map[i + 1]
        }
      }
      a[y * RELIEF_W + x] = s / 4
    }
  }
  // a box blur, three times each way (near enough a gaussian)
  let b = new Float32Array(a.length)
  const R = near ? NEAR_BLUR : RELIEF_BLUR
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < RELIEF_H; y++) {
      const o = y * RELIEF_W
      let acc = 0
      for (let x = -R; x <= R; x++) acc += a[o + Math.min(RELIEF_W - 1, Math.max(0, x))]
      for (let x = 0; x < RELIEF_W; x++) {
        b[o + x] = acc / (2 * R + 1)
        acc += a[o + Math.min(RELIEF_W - 1, x + R + 1)] - a[o + Math.max(0, x - R)]
      }
    }
    ;[a, b] = [b, a]
    for (let x = 0; x < RELIEF_W; x++) {
      let acc = 0
      for (let y = -R; y <= R; y++) acc += a[Math.min(RELIEF_H - 1, Math.max(0, y)) * RELIEF_W + x]
      for (let y = 0; y < RELIEF_H; y++) {
        b[y * RELIEF_W + x] = acc / (2 * R + 1)
        acc += a[Math.min(RELIEF_H - 1, y + R + 1) * RELIEF_W + x] - a[Math.max(0, y - R) * RELIEF_W + x]
      }
    }
    ;[a, b] = [b, a]
  }
  ;(near ? nears : reliefs).set(map, a)
  return a
}
/** the face's form at a point of the portrait's 800 x 1000 (0 to 1), smoothly between its cells */
const reliefAt = (r: Float32Array, px: number, py: number) => {
  const x = Math.min(RELIEF_W - 1.001, Math.max(0, px / 2 - 0.5))
  const y = Math.min(RELIEF_H - 1.001, Math.max(0, py / 2 - 0.5))
  const x0 = x | 0
  const y0 = y | 0
  const fx = x - x0
  const fy = y - y0
  const i = y0 * RELIEF_W + x0
  const top = r[i] + (r[i + 1] - r[i]) * fx
  const bot = r[i + RELIEF_W] + (r[i + RELIEF_W + 1] - r[i + RELIEF_W]) * fx
  return top + (bot - top) * fy
}

/** the field drawing a face: per face, its lines (N points each, in the portrait's 800 x 1000 space), each with the ring it
 *  comes from (0 to 2) and its stretch of that ring (a0 to a1, radians round the ring); m 0 = rings, 1 = the face; fade, the drawing's
 *  strength; box, the portrait (a selector) */
export type Morph = {
  data: { ring: number; pts: number[]; a0: number; a1: number }[][]
  box: string
  m: number
  face: number
  fade: number
}

const VB_W = 1200
const VB_H = 900
const POINTS = 288
/** the steps through the 288 points a ring may take (divisors of 288): small rings need fewer points for the same smoothness */
const STRIDES = [12, 9, 8, 6, 4, 3, 2, 1]

// the angles' sines and cosines, once
const COS = new Float32Array(POINTS + 1)
const SIN = new Float32Array(POINTS + 1)
const S3 = new Float32Array(POINTS + 1)
const C3 = new Float32Array(POINTS + 1)
const S5 = new Float32Array(POINTS + 1)
const C5 = new Float32Array(POINTS + 1)
const S7 = new Float32Array(POINTS + 1)
const C7 = new Float32Array(POINTS + 1)
for (let j = 0; j <= POINTS; j++) {
  const a = (j / POINTS) * Math.PI * 2
  COS[j] = Math.cos(a)
  SIN[j] = Math.sin(a)
  S3[j] = Math.sin(3 * a)
  C3[j] = Math.cos(3 * a)
  S5[j] = Math.sin(5 * a)
  C5[j] = Math.cos(5 * a)
  S7[j] = Math.sin(7 * a)
  C7[j] = Math.cos(7 * a)
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** a critically damped spring step: value v with velocity s moves toward target, w = how quickly (1/s) */
const spring = (v: number, s: number, target: number, w: number, dt: number): [number, number] => {
  const acc = w * w * (target - v) - 2 * w * s
  const s2 = s + acc * dt
  return [v + s2 * dt, s2]
}

export default function LiveContours({
  className = '',
  rings = 14,
  cx = 760,
  cy = 420,
  step = 46,
  frame = 1,
  anchor = 'top',
  centerOn,
  parallax = 0,
  drive,
  avoid,
  reveal = false,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const revealRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rv = revealRef.current
    const rvx = rv ? rv.getContext('2d') : null
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    const touch = window.matchMedia?.('(pointer: coarse)').matches === true
    const still = reduced || touch
    if (touch && !reduced) canvas.classList.add('contour-drift')

    let w = 0
    let h = 0
    let blank = false // cleared while switched off (drive.on = 0)
    let morphEl: Element | null = null // the portrait the field draws
    let portraitEl: Element | null = null // the founders' portrait the rings draw
    let dpr = 1
    let scale = 1
    let ox = 0
    let oy = 0
    let color = '#6f7369'
    let ink = '#ece7dc'
    let chrome = '#f4f4f0' // the chrome mark's brightest (the sheen)
    const size = () => {
      const r = canvas.getBoundingClientRect()
      dpr = touch ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      w = r.width
      h = r.height
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      if (rv) {
        rv.width = canvas.width
        rv.height = canvas.height
      }
      // "cover", like the SVG's xMidYMid slice
      const fh = h * frame
      scale = Math.max(w / VB_W, fh / VB_H)
      ox = (w - VB_W * scale) / 2
      oy = (anchor === 'bottom' ? h - fh : 0) + (fh - VB_H * scale) / 2
      color = getComputedStyle(canvas).color || color
      ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || ink
      chrome = getComputedStyle(document.documentElement).getPropertyValue('--chrome-1').trim() || chrome
      canvasBg = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || canvasBg
      dirty = true
    }

    // the pointer: where it is (eased), how strongly it pulls (a spring toward a target that fades after it stops), the ripples' energy
    // (and its eased velocity, vx / vy, px per second: the lines drift along with it)
    const m = { x: -9999, y: -9999, tx: -9999, ty: -9999, px: -9999, py: -9999, pull: 0, pullV: 0, energy: 0, inside: false, vx: 0, vy: 0 }
    // the drift: how far the lines are carried along with the pointer (seconds of its travel), and the most (a share of the bell's reach)
    const DRAG_T = 0.08
    const DRAG_MAX = 0.55
    let lastMove = -1e9
    let lastScreen = { x: NaN, y: NaN }
    let lastScroll = -1e9
    let dirty = true
    const onMove = (e: PointerEvent) => {
      // the pointer didn't move on screen (an event the browser sends after a scroll): not movement
      if (e.clientX === lastScreen.x && e.clientY === lastScreen.y) return
      lastScreen = { x: e.clientX, y: e.clientY }
      const r = canvas.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      m.inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height
      if (!m.inside) return
      m.tx = x
      m.ty = y
      if (m.x < -9000) {
        m.x = x
        m.y = y
      }
      lastMove = performance.now()
    }
    const onLeave = () => {
      m.inside = false
    }
    const onScroll = () => {
      lastScroll = performance.now()
      // (so scrolling doesn't switch the animation off: the pointer is still there while the page scrolls under it: it is placed
      // again over this canvas, and counts as moving, so the lines keep parting round it and flow past it)
      if (Number.isNaN(lastScreen.x)) return
      const r = canvas.getBoundingClientRect()
      const x = lastScreen.x - r.left
      const y = lastScreen.y - r.top
      m.inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height
      if (!m.inside) return
      m.tx = x
      m.ty = y
      if (m.x < -9000) {
        m.x = x
        m.y = y
      }
      lastMove = lastScroll
    }

    // the root elements (centerOn) and the depth parallax's eased pointer offset (-0.5..0.5 of the canvas)
    const rootSel = centerOn === undefined ? [] : Array.isArray(centerOn) ? centerOn : [centerOn]
    const rootEls: (Element | null)[] = rootSel.map(() => null)
    const pp = { x: 0, y: 0 }
    let lastDrive = ''
    const start = performance.now()
    let prev = start

    // ---- the founders' faces, drawn by the field's own lines. The face is a set of fine arches round one middle below the chin
    // (the field's rings tightened into a fingerprint's arch, no rings on the face), every one the page's even hairline,
    // lit only by the light on the face. In four steps:
    //   1. arriving: the strands from the map never gather to a point. Each runs down from its ring on the lot and lands on its own arch,
    //      just over the head, with a light running at its tip; from there the arches draw out down both sides, the top of the head first,
    //      each with a light at its drawing ends, so the lines from the map are the lines that draw the face
    //   2. the face: each line lit in its own parts: lights run along the lines as you scroll, each line its own, so the stretches over
    //      the brow, the cheekbones, the nose and the jaw catch the light in turn (no band or spotlight)
    //   3. changing founder: the same lines turn into the next face while the lights run along them
    //   4. leaving: the lines are undrawn from the top of the head down, with a light at each retreating end, and carry on below
    const RIDGES = 165 // the arches, from the middle out
    const RIDGE_GAP = 2.9 // between them, in ring units (the field's rings are 52 apart)
    const WHORL_X = 400 // the arches' middle, below the chin, in the portrait's 800 x 1000
    const WHORL_Y = 960
    const FACE_GAMMA = 0.95
    // the neck's extra light, round its middle in the portrait's 800 x 1000
    const NECK_X = 430
    const NECK_Y = 775
    const NECK_RX = 70
    const NECK_RY = 60
    const NECK_LIFT = 0.9 // as a share of the light the photo gives there
    const NECK_FLOOR = 0.16 // and a little even where it gives none
    const FACE_BUCKETS = 32 // brightnesses drawn together (12 showed as steps in each line's width, a grainy, jagged look)
    const FACE_LINE = 0.8 // the face's lines: the page's hairline (px)
    const HAIR_LINE = 0.65 // the arches beyond the face: the field's hairline
    const PEN_LINE = 1.25 // the pen drawing's line
    const HAIR_BUCKETS = 10
    // the lights are a chrome sheen that knows the face, so it reads like a monogram. Its features (the
    // page's guides: the brow, the nose, the cheekbones, the lips, the jaw) are always a touch brighter, like the bevels of the chrome mark,
    // and a highlight slides along each in turn, brow to jaw, round and round (time, and the scroll moves it on)
    const SHEEN_BUCKETS = 8
    const SHEEN_CYCLE = 6.5 // seconds for the highlight to pass over every feature
    const SHEEN_TURN = 0.16 // the share of the cycle between one feature's highlight and the next's
    const SHEEN_PASS = 0.36 // the share of the cycle one feature's highlight takes to slide along it
    const SHEEN_BEVEL = 0.3 // how much brighter the features' lines are between highlights
    const SHEEN_CORE = 34 // the highlight's core (px of the portrait's 800 x 1000), either side of its middle
    const SHEEN_REACH = 80 // how far before a feature's start the highlight sets off (and past its end it goes)
    const STRANDS = 6 // the rings on the lot that run down to the face
    const STREAM_RUN = 0.42 // streamed: the share of the arrival each line takes to come in and run round its arch
    const STREAM_JOIN = 0.35 // where a streamed line joins its arch: this far (radians) past the arch's leftmost point, up towards the top
    const faceInk: Path2D[] = []
    const hairInk: Path2D[] = []
    const frontInk: Path2D[] = [] // the lights at the ends of lines being drawn on or off
    const rootInk: Path2D[] = [] // face only: the lines running on past the person into the background
    const ROOT_BUCKETS = 12
    const ROOT_DIM = 0.26 // how much darker the lines beyond the person are, to give the face more contour
    const ROOT_LINE = 0.9 // in the face's own ink, so the root lines read as the face's lines carrying on
    let strandInk = new Path2D() // the lot's rings and the strands, as the field draws them
    let strandTips = new Path2D() // the light at each strand's tip
    let leadInk = new Path2D() // streamed: the lines on their way in from the lot
    let penInk = new Path2D() // the pen drawing
    let penTip = new Path2D() // the pen's lit tip
    let portraitFill = 1 // style 'pen': the face's own lines' strength
    let portraitEngrave = false // style 'calm': the face's lines as an engraving, thicker where the face is lit
    let sheenOn = false // whether the face has guides for the sheen
    // every arch's points and the light on the face along it, kept so the lights that run along the lines can be drawn each frame without
    // working the arches out again
    let ptX = new Float32Array(0)
    let ptY = new Float32Array(0)
    let ptLit = new Float32Array(0)
    // and, per point, the sheen's guide there: how strongly it catches it (0 = not on a feature), how far along the feature,
    // and the feature's turn
    let ptM = new Float32Array(0)
    let ptU = new Float32Array(0)
    let ptT = new Float32Array(0)
    let ptO = new Uint8Array(0)
    let ptN = 0
    const arcStart: number[] = []
    const arcLen: number[] = []
    const keep = (x: number, y: number, lit: number, gm: number, gu: number, gt: number, go: number) => {
      if (!sheenOn) return // (the points are only kept for the sheen)
      if (ptN >= ptX.length) {
        const n = Math.max(4096, ptX.length * 2)
        const grow = <T extends Float32Array | Uint8Array>(a: T, b: T) => (b.set(a), b)
        ptX = grow(ptX, new Float32Array(n))
        ptY = grow(ptY, new Float32Array(n))
        ptLit = grow(ptLit, new Float32Array(n))
        ptM = grow(ptM, new Float32Array(n))
        ptU = grow(ptU, new Float32Array(n))
        ptT = grow(ptT, new Float32Array(n))
        ptO = grow(ptO, new Uint8Array(n))
      }
      ptX[ptN] = x
      ptY[ptN] = y
      ptLit[ptN] = lit
      ptM[ptN] = gm
      ptU[ptN] = gu
      ptT[ptN] = gt
      ptO[ptN] = go
      ptN++
    }
    // once nothing is moving the face, its lines are kept and drawn again as they are (with a gentle breath)
    let portraitKey = ''
    let portraitT = 0 // the time the arches' own slow movement is shown at (held while the face rests)
    let portraitLast = -1 // the page's clock at the last portrait frame (the arches' clock runs on from where it was held, never jumps)
    let portraitCx = 0
    let portraitCy = 0
    let portraitLight: Portrait['light'] = undefined
    let canvasBg = 'rgb(20 22 18)' // the page's colour (read below)
    const drawPortrait = (pt: Portrait, fb: DOMRect, t: number, c0x: number, c0y: number) => {
      const cr = canvas.getBoundingClientRect()
      const fx0 = fb.left - cr.left
      const fy0 = fb.top - cr.top
      const kx = 800 / fb.width
      const ky = 1000 / fb.height
      const fA = Math.max(0, Math.min(pt.maps.length - 1, Math.floor(pt.face)))
      const fB = Math.min(pt.maps.length - 1, fA + 1)
      const fm = fB === fA ? 0 : Math.min(1, Math.max(0, pt.face - fA))
      // (face only: the lines' form moves the whole way from one face to the next; the light changes faces in the middle of it,
      // so the two faces never sit on the lines together for long)
      const fmL0 = pt.style === 'calm' ? smoothstep(0.25, 0.75, fm) : fm
      // (while the lines are sculpted into the next face, each point's light changes over with its own lines: set per point below)
      let fmL = fmL0
      let sculptHere = 0 // how much the lines at a point are being reshaped right now (0 to 1)
      const mA = pt.maps[fA]
      const mB = pt.maps[fB]
      // the sheen's guides: the nearer face's, fading out and in through the change of founder
      const gList = pt.guides?.[fm < 0.5 ? fA : fB]
      const GF = gList && gList.length ? guideField(gList) : null
      const gStrength = Math.abs(1 - 2 * fm)
      // the face at a point: the light there (returned) and how much of the person is there (inside), each 0 to 1; and the guide there
      let inside = 0
      let gM = 0
      let gU = 0
      let gT = 0
      let gO = 0
      const light = (x: number, y: number) => {
        inside = 0
        gM = 0
        if (!mA) return 0
        const ux = (x - fx0) * kx + 0.5
        const uy = (y - fy0) * ky + 0.5
        if (ux < 0 || uy < 0 || ux >= 800 || uy >= 1000) return 0
        const px = ux | 0 // (as Math.round, quicker)
        const py = uy | 0
        const i = (py * 800 + px) * 2
        const B = fm > 0.001 && mB ? mB : mA
        inside = mA[i + 1] + (B[i + 1] - mA[i + 1]) * fmL
        if (GF) {
          const c = ((py / GUIDE_CELL) | 0) * GUIDE_W + ((px / GUIDE_CELL) | 0)
          gM = GF.m[c] * gStrength
          gU = GF.u[c]
          gT = GF.len[c]
          gO = GF.order[c]
        }
        return mA[i] + (B[i] - mA[i]) * fmL
      }
      const e = smoothstep(0, 1, Math.min(1, Math.max(0, pt.rise)))
      const wt = Math.min(1, Math.max(0, pt.weight))
      const arrive = Math.min(1, Math.max(0, pt.arrive ?? 1))
      const undraw = Math.min(1, Math.max(0, pt.undraw ?? 0))
      const land = pt.style === 'calm' ? Math.min(1, Math.max(0, pt.land ?? 0)) : 0
      // the pointer's lens (calm): how strongly it parts the lines (its spring) and how much they swirl (its speed)
      const lensK = pt.style === 'calm' && m.x > -9000 ? Math.max(0, m.pull) : 0
      const lensE = lensK > 0.003 ? m.energy : 0
      void lensE
      const lensX = m.x // (the pointer, before the arches' own m hides it)
      const lensY = m.y
      const lensVX = m.vx
      const lensVY = m.vy
      portraitLight = pt.light
      // while the face rests, the arches' own slow movement is held; it carries on otherwise
      const resting = e > 0.999 && arrive >= 1 && (wt > 0.999 || wt < 0.001)
      // (so no jitter: held while resting, the clock then runs on from where it was; it used to jump to the
      // present, and every line leapt as the face stopped resting)
      const dtP = portraitLast < 0 ? 0 : Math.min(0.05, Math.max(0, t - portraitLast))
      portraitLast = t
      if (!resting) portraitT += dtP
      const tNow = t // the page's own clock, for the field's opening fade
      const key = [e.toFixed(4), wt.toFixed(4), pt.face.toFixed(4), fb.left | 0, fb.top | 0, fb.width | 0, c0x | 0, c0y | 0, (drive?.swell ?? 0).toFixed(4), portraitT.toFixed(3), undraw.toFixed(4), arrive.toFixed(4), mA ? 1 : 0, w | 0, h | 0, pt.style ?? 'crown', GF ? 1 : 0, pt.pen ? `${pt.pen.face} ${pt.pen.lead.toFixed(4)} ${pt.pen.draw.toFixed(4)} ${pt.pen.erase.toFixed(4)}` : '', (pt.fill ?? 1).toFixed(3), land.toFixed(4), lensK > 0.003 ? `${lensX.toFixed(1)} ${lensY.toFixed(1)} ${lensK.toFixed(3)} ${lensVX.toFixed(0)} ${lensVY.toFixed(0)}` : ''].join(' ')
      // the field's slow drift across the section, as one shift of the whole drawing
      const DRIFT_DEPTH = pt.style === 'calm' ? 0.1 : 0.32 // (calm: the face nearly still)
      const dx = DRIFT_DEPTH * (-pp.x * parallax + (drive?.x ?? 0))
      const dy = DRIFT_DEPTH * (-pp.y * parallax * 0.7 + (drive?.y ?? 0))
      const shown = (fresh: boolean) => {
        const br = still || fresh ? 1 : 1 + 0.004 * Math.sin(t * 0.55) // a gentle breath while the lines are kept
        ctx.save()
        ctx.translate(portraitCx + dx, portraitCy + dy)
        ctx.scale(br, br)
        ctx.translate(-portraitCx, -portraitCy)
        strokePortrait(wt, tNow)
        ctx.restore()
      }
      if (key === portraitKey) {
        shown(false)
        return
      }
      portraitKey = key
      t = portraitT
      const ax = 1.35 + (0.94 - 1.35) * e
      const ay = 0.82 + (1.0 - 0.82) * e
      const calm = 1 - 0.45 * e
      // the arches' middle: from the field's root to below the chin
      const mx1 = fx0 + WHORL_X / kx
      const my1 = fy0 + WHORL_Y / ky
      const mx = c0x + (mx1 - c0x) * e
      const my = c0y + (my1 - c0y) * e
      const cut = smoothstep(0.55, 0.95, e)
      portraitCx = mx
      portraitCy = my
      const fcx = fx0 + fb.width / 2
      const fcy = fy0 + fb.height * 0.42
      const ifw = 1 / (fb.width * 1.1) // (the face's reach, for the distances below)
      const ifh = 1 / (fb.height * 0.85)
      for (let b = 0; b < FACE_BUCKETS; b++) faceInk[b] = new Path2D()
      for (let b = 0; b < HAIR_BUCKETS; b++) hairInk[b] = new Path2D()
      for (let b = 0; b < 6; b++) frontInk[b] = new Path2D() // 0 to 2: ends being drawn on; 3 to 5: ends drawing back
      for (let b = 0; b < ROOT_BUCKETS; b++) rootInk[b] = new Path2D()
      strandInk = new Path2D()
      strandTips = new Path2D()
      leadInk = new Path2D()
      penInk = new Path2D()
      penTip = new Path2D()
      const penStyle = pt.style === 'pen'
      // calm: faces made of lines, kept uncluttered: only the face's own lines show, the arches all there, brought in by one
      // soft sweep across the face (top left to bottom right) as it arrives and taken away by the same sweep, downward, as it leaves
      const calmStyle = pt.style === 'calm'
      // (the lines flowing in are what form the face, as if molded into it): the lines move. Each bends over the face's form (its relief), so
      // changing founder they slide from one face's form into the next; arriving, they flow in from wide, faint rings and close onto the
      // face as it rises out of them; leaving, the face flattens back into them and they flow on down to the next section
      const rA = calmStyle && mA ? reliefOf(mA) : null
      const rB = calmStyle && mB ? reliefOf(mB) : null
      const RELIEF = 0.034 * fb.height // how far the brightest of the face lifts a line (px)
      const FLOW = 0.9 // how much wider an arch is when it sets off on its way in (or has gone on its way out)
      const SINK = 0.4 * fb.height // leaving: how far down the lines flow on
      // leaving (the lines run down into the next section): the face's own lines fade where they are, and the
      // flowy lines (the roots) carry on across where the face was and run down, stretching and gathering toward the middle of the page,
      // off the bottom into the next section
      const RUN = 1.1 * fb.height // how far the lowest parts of the roots run down
      const GATHER = 0.35 // how much they gather toward the middle of the page as they go
      const midX = cr.width * 0.5
      const ROOTS = 0.5 // the lines running on past the person, as a share of the arriving lines' strength
      // (flowy, random in a controlled way): only every third line runs on, and the
      // further it gets from the person the more it sways, in slow curves of its own; neighbours sway alike, so they braid loosely
      const ROOT_EVERY = 3
      const SWAY = 0.075 * fb.height // the furthest a root sways (px)
      const nA = calmStyle && mA ? reliefOf(mA, true) : null
      const nB = calmStyle && mB ? reliefOf(mB, true) : null
      // landing (the exit synced with the next section's animation): the run-down lines are
      // drawn back in as they coil into the rings round the next place: their sway and their run down go (with the arches' move there),
      // and each becomes the whole ring, as bright as the field's own
      const landRun = 1 - smoothstep(0, 0.75, land) // what is left of the run down and the sway
      const landInk = smoothstep(0.35, 0.8, land) // how far each line is the whole ring (only once they are nearly there)
      // (and on the way, the lines between the rings-to-be thin out, so only a few travel all the way: never a screen full of lines)
      const landThin = 1 - smoothstep(0.15, 0.65, land)
      // changing founder (a morphing, sculpting animation): the next face is sculpted out of the lines, its
      // strongest forms (the brow, the nose, the cheekbones) pressed up first and the finer parts after; each part goes a little past its
      // new form and settles back, like clay pushed into shape, and catches a little light while it is being reshaped
      const SCULPT_LAG = 0.45 // how much later the faintest parts start than the strongest (a share of the change)
      const SCULPT_OVER = 2.2 // how far past its new form a part goes before it settles (back-out ease)
      const SCULPT_GLINT = 0.45 // the light caught by lines being reshaped
      // the body (the lower middle of the founders has lines too, the flowing lines, not the face's): below the chin the flowing lines run on across the person too (they stayed off the person everywhere), and
      // flow there as they do round the face
      const CHIN = 0.66 // where the body starts, down the portrait (0 top, 1 bottom), fading in to CHIN + 0.12
      // the pointer: round it the lines part like a soft lens (pushed outward on a smooth bell, never folding over), wide and gentle,
      // with no swirl; the lines slip between each other under the pointer (WEAVE, below), subtly; the bulge and the drift along with
      // the pointer are kept only as a trace, and the face's light does not dim under it
      const LENS_R = 0.075 * fb.height // the reach (the bell's width, px)
      const LENS_2R2 = 2 * LENS_R * LENS_R
      const LENS_CUT2 = 9 * LENS_R * LENS_R // beyond 3 reaches, nothing
      const LENS_PUSH = 0.012 * fb.height // the furthest a line is pushed aside (px)
      const LENS_DIM = 0 // how much of the face's light goes under the pointer
      const WEAVE = 0.45 // how far a line slips toward the next, as a share of the gap between them
      let lensDX = lensVX * DRAG_T * 0.25
      let lensDY = lensVY * DRAG_T * 0.25
      const lensDL = Math.sqrt(lensDX * lensDX + lensDY * lensDY)
      if (lensDL > DRAG_MAX * LENS_R) {
        lensDX *= (DRAG_MAX * LENS_R) / lensDL
        lensDY *= (DRAG_MAX * LENS_R) / lensDL
      }
      // (off the canvas nothing is drawn: those points only carry the line on, and skip the costly work)
      const OFF = 60
      portraitFill = penStyle ? Math.min(1, Math.max(0, pt.fill ?? 1)) : 1
      portraitEngrave = calmStyle
      sheenOn = !!GF
      ptN = 0
      arcStart.length = 0
      arcLen.length = 0
      // traced: each line drawn end to end by its tip, from its left foot over the head to its right foot
      const stream = pt.style === 'stream'
      const trace = pt.style === 'trace' || stream // (streamed lines run round their arches as traced ones do, and leave the same way)
      // step 1, the timing: strand k (the lot's ring k; the outer ones leave first) sets off at go(k) and lands on arch landOn(k), just over
      // the head (the topmost arches, a few apart); the arches then draw on from the top of the head down
      const M = RIDGES - 1
      const TRAVEL = 0.4
      const go = (k: number) => 0.12 + 0.025 * (STRANDS - 1 - k)
      const landOn = (k: number) => M - (STRANDS - 1 - k) * 6
      const landTop = go(STRANDS - 1) + TRAVEL // the first to land (the outermost ring, on the topmost arch)
      const landLast = go(0) + TRAVEL
      // (traced, each tip has the whole line to run, so it is given longer and the arches start closer together)
      const SPREAD = trace ? 0.13 : 0.22 // from the last landing down to the lowest arch
      const DRAW = trace ? 0.21 : 0.12 // each arch's own drawing out
      const startOf = (m: number) => {
        const top = landOn(0)
        if (m >= top) return landTop + ((M - m) / Math.max(1, M - top)) * (landLast - landTop)
        return landLast + (SPREAD * (top - m)) / Math.max(1, top)
      }
      const apexX: number[] = []
      const apexY: number[] = []
      const perRing = RIDGES / rings
      for (let m = M; m >= 0; m--) {
        const i = Math.min(rings - 1, Math.floor(m / perRing))
        const first = Math.ceil(i * perRing)
        const lead = m === first
        const rFrom = lead ? 30 + i * step : 30 + (m / perRing) * step
        const rTo = (m + 1) * RIDGE_GAP
        const r = rFrom + (rTo - rFrom) * e
        const q = (r - 30) / step
        const qi = Math.max(0, q)
        const depth = rings > 1 ? Math.pow(Math.min(1, qi / (rings - 1)), 1.4) : 0
        const near = 1 + 0.75 * Math.pow(1 - Math.min(1, qi / Math.max(1, rings - 1)), 1.5)
        const reveal = still ? 1 : Math.min(1, Math.max(0, (tNow - 0.05 * i) / 1.3))
        const major = lead && i % 5 === 4
        const baseA = Math.min(0.9, (major ? 0.55 : 0.32) * near) * (1 - Math.pow(1 - reveal, 3))
        const part = lead ? 1 : smoothstep(0, 0.16, e)
        const alpha = baseA * part
        // the whorl's small middle, under the shoulders, gives way (also the field's own small rings, so no circles show on the chest)
        const core = smoothstep(0.22, 0.42, rTo / (RIDGES * RIDGE_GAP))
        const swell = drive && !calmStyle ? 1 + drive.swell * (0.25 + 0.75 * depth) : 1 // (calm: no swell)
        // calm: arriving, each arch flows in (the outer ones first) and settles; leaving, it flattens and flows out and down
        // (the inner ones first); flow, how far it is from its place
        const ord = m / M
        const settle = !calmStyle || arrive >= 1 ? 1 : smoothstep(0, 1, (arrive - 0.34 * (1 - ord)) / 0.66)
        const goneOut = calmStyle && undraw > 0 ? smoothstep(0, 1, (undraw - 0.3 * ord) / 0.7) : 0
        const flow = 1 - settle // (leaving, the arches no longer widen; the roots run down instead)
        const flowE = flow * flow * (3 - 2 * flow)
        // the face's form lifts the line as the arch settles, and lets it go first as it leaves
        const relAmp = rA ? RELIEF * smoothstep(0.4, 1, settle) * (1 - smoothstep(0, 0.55, goneOut)) : 0
        // the face's light comes up on the line as it settles, and goes as it leaves
        const litK = calmStyle ? smoothstep(0.3, 1, settle) * (1 - smoothstep(0.05, 0.6, goneOut)) : 1
        // the arch itself, as a faint hairline everywhere, while it is on its way in or out
        // (arriving, brightest as it closes onto the face, so the lines coming in read as one wave; never the whorl's small middle)
        const hairK = !calmStyle
          ? 0
          : (undraw > 0 ? 0 : (0.3 * (1 - settle) + 2.2 * settle * (1 - settle)) * smoothstep(0, 0.16, arrive)) * core
        // (the lines branch off from the face, so it looks rooted in the background): while the face is shown, its lines run on past the
        // person, faint, fading into the dark; they come in as the arch settles and go with the face as it leaves
        // (the lines that make up the face and the lines that flow out are the same): every face line carries on
        // out of the face; most fade soon after, and every third runs on further
        const isRoot = calmStyle
        const longRoot = m % ROOT_EVERY === 0
        // (leaving, the roots stay, a little brighter, until the section has scrolled on)
        // (fewer lines outside the face, so it is less congested): one
        // short root in three runs on only as a whisper, so the set round the person is thinner; the long ones and the face are as before
        // (and as the lines coil into the rings, leaving, every line is there again)
        const thin = !longRoot && m % ROOT_EVERY === 1 ? 1 - 0.85 * (1 - landInk) : 1
        const rootK = isRoot ? ROOTS * thin * (core + (1 - core) * landInk) * settle * (1 + 0.7 * smoothstep(0, 0.35, goneOut)) * (lead ? 1 : landThin) : 0
        // each line's sway: two slow waves round the arch. Their phases change
        // only slowly from one line to the next, so neighbours sway together, nearly parallel, and never cross; the variety comes in long
        // swells across the set
        const ph1 = 1.3 * Math.sin(m * 0.045) + 0.8 * Math.sin(m * 0.017 + 1.3)
        const ph2 = 1.1 * Math.sin(m * 0.031 + 0.7) + 0.9 * Math.sin(m * 0.012 + 2.4)
        const swayK = isRoot ? SWAY * settle * (1 + 0.6 * smoothstep(0, 0.5, goneOut)) : 0
        const myM = my + (isRoot ? 0 : 0.35) * SINK * goneOut * goneOut
        const R = (r + (still ? 0 : 7 * Math.min(1, Math.max(0, r / 30)) * Math.sin(q * 0.85 - t * 0.55))) * swell * (1 + FLOW * flowE)
        // (on its way, the arch's own waves run round it, so it visibly flows)
        // (and while the face is sculpted into the next, the arches' waves run round a little, so every line visibly moves)
        const k = q + (still ? 0 : t * (0.11 + qi * 0.004)) + 2.6 * flowE + (calmStyle ? 1.1 * Math.sin(Math.PI * fm) : 0)
        const c3 = 0.08 * calm * Math.cos(k * 0.7)
        const s3 = 0.08 * calm * Math.sin(k * 0.7)
        const c5 = 0.05 * calm * Math.cos(-k * 1.3)
        const s5 = 0.05 * calm * Math.sin(-k * 1.3)
        const c7 = 0.03 * calm * Math.cos(k * 0.4)
        const s7 = 0.03 * calm * Math.sin(k * 0.4)
        const RX = R * ax * scale
        const RY = R * ay * scale
        // (the pointer's weave: the gap to the next line (px) and this line's own way and amount, golden-angle apart from its neighbours')
        const gapPx = RIDGE_GAP * scale * Math.max(ax, ay)
        const weaveM = Math.sin(m * 2.39996 + 0.6)
        const span = lead ? Math.PI * 2 : Math.PI * 2 - (Math.PI - 0.8) * cut
        const a0 = 1.5 * Math.PI - span / 2
        // where the strands land on the arch, worked out whether or not it is drawn yet: its top (at the top, the wobble is
        // 1 + c3 - c5 - s7), or traced, its left foot, where its tip sets off
        if (trace) {
          const wob0 = 1 + Math.sin(3 * a0) * c3 + Math.cos(3 * a0) * s3 + Math.sin(5 * a0) * c5 + Math.cos(5 * a0) * s5 + Math.cos(7 * a0) * c7 - Math.sin(7 * a0) * s7
          apexX[m] = mx + RX * wob0 * Math.cos(a0)
          apexY[m] = my + RY * wob0 * Math.sin(a0)
        } else {
          apexX[m] = mx
          apexY[m] = my - RY * (1 + c3 - c5 - s7)
        }
        if (alpha < 0.003) continue
        // drawn on (step 1) and undrawn (step 4): how much of the arch, either side of its top (traced: from its left foot), is there
        const delay = (1 - m / RIDGES) * 0.55
        // (pen style: the arches are all there, fading in and out with the fill, never drawn on or undrawn)
        const gone = lead || penStyle || calmStyle ? 0 : smoothstep(0, 1, Math.min(1, Math.max(0, (undraw - delay) / 0.45)))
        let drawn = arrive >= 1 || penStyle || calmStyle ? 1 : smoothstep(0, 1, Math.min(1, Math.max(0, (arrive - startOf(m)) / DRAW)))
        // streamed: where the line joins its arch (a little above the arch's leftmost point, beside the head), as a point along the arch
        let jE = 0
        const nPtsS = Math.max(24, Math.ceil((span * Math.max(RX, RY)) / (calmStyle ? 5.4 : 4.4)))
        if (stream && arrive < 1) {
          // the line's way in, from the lot (the lines leave it side by side, as one ribbon, the outer arches' lines first and
          // on the outside) down and round into the arch's left foot, arriving along the arch; its head runs the way in and then on round
          // the arch, and its tail follows down the way in, so once it is in, only the arch is left
          const order = (M - m) / M
          const s0 = 0.05 + 0.5 * order
          const hRaw = Math.min(1, Math.max(0, (arrive - s0) / STREAM_RUN))
          const h = hRaw * hRaw * (3 - 2 * hRaw)
          const aE = Math.PI + STREAM_JOIN
          jE = Math.min(nPtsS, Math.max(0, ((aE - a0) / span) * nPtsS))
          const wobE = 1 + Math.sin(3 * aE) * c3 + Math.cos(3 * aE) * s3 + Math.sin(5 * aE) * c5 + Math.cos(5 * aE) * s5 + Math.cos(7 * aE) * c7 - Math.sin(7 * aE) * s7
          const fx = mx + RX * wobE * Math.cos(aE)
          const fy = my + RY * wobE * Math.sin(aE)
          // the arch's direction there (on round, over the head)
          let tx = -RX * Math.sin(aE)
          let ty = RY * Math.cos(aE)
          const tl = Math.hypot(tx, ty) || 1
          tx /= tl
          ty /= tl
          const sx = c0x + (0.5 - order) * 90
          const sy = c0y
          const dist = Math.hypot(fx - sx, fy - sy)
          // (down from the lot, then swinging in under the join to arrive going up and over the head)
          const p1x = sx + (fx - sx) * 0.2
          const p1y = sy + Math.max(80, (fy - sy) * 0.8)
          const p2x = fx - tx * Math.min(260, dist * 0.4)
          const p2y = fy - ty * Math.min(260, dist * 0.4)
          // the longer way round from the join (over the head to the right foot); the way down to the left foot is drawn in the same time
          const archLen = ((nPtsS - jE) / nPtsS) * ((span * (RX + RY)) / 2)
          // the way in, measured
          const N = 28
          const wx: number[] = []
          const wy: number[] = []
          const wl: number[] = [0]
          for (let n = 0; n <= N; n++) {
            const u = n / N
            const v = 1 - u
            wx.push(v * v * v * sx + 3 * v * v * u * p1x + 3 * v * u * u * p2x + u * u * u * fx)
            wy.push(v * v * v * sy + 3 * v * v * u * p1y + 3 * v * u * u * p2y + u * u * u * fy)
            if (n > 0) wl.push(wl[n - 1] + Math.hypot(wx[n] - wx[n - 1], wy[n] - wy[n - 1]))
          }
          const leadLen = Math.max(1, wl[N])
          const total = leadLen + archLen
          const head = h * total
          const tail = Math.min(head, Math.min(1, Math.max(0, (h - 0.3) / 0.7)) * leadLen)
          drawn = Math.min(1, Math.max(0, (head - leadLen) / archLen))
          if (head > 0 && tail < leadLen) {
            const to = Math.min(head, leadLen)
            let started = false
            const tipFrom = Math.max(tail, to - 70)
            for (let n = 0; n <= N; n++) {
              if (wl[n] < tail || wl[n] > to) continue
              if (!started) {
                leadInk.moveTo(wx[n], wy[n])
                started = true
              } else leadInk.lineTo(wx[n], wy[n])
            }
            // its lit head, while it is still on its way in
            if (head < leadLen) {
              started = false
              for (let n = 0; n <= N; n++) {
                if (wl[n] < tipFrom || wl[n] > to) continue
                if (!started) {
                  strandTips.moveTo(wx[n], wy[n])
                  started = true
                } else strandTips.lineTo(wx[n], wy[n])
              }
            }
          }
        }
        if (drawn <= 0) continue
        const nPts = nPtsS
        const streamIn = stream && drawn < 1
        // crown: how far from the top (either side) a point is, and how far the gap at the top and the drawn part reach; traced: how far
        // from the left foot, the gap taken from the left foot, and the drawn part from it
        const half = trace ? nPts + 1 : nPts / 2 + 1
        const gap = gone * half
        const reach = drawn >= 1 ? Infinity : drawn * half
        const FRONT = Math.max(4, nPts * (trace ? 0.07 : 0.05)) // the lit length at a drawing end
        let px = 0
        let py = 0
        let lastHair = -1
        let lastFace = -1
        let lastFront = -1
        let lastRoot = -1
        arcStart.push(ptN)
        const cd = Math.cos(span / nPts)
        const sd = Math.sin(span / nPts)
        let ca = Math.cos(a0)
        let sa = Math.sin(a0)
        for (let j = 0; j <= nPts; j++) {
          if (j > 0) {
            const nc = ca * cd - sa * sd
            sa = sa * cd + ca * sd
            ca = nc
          }
          const c2 = ca * ca - sa * sa
          const s2 = 2 * sa * ca
          const c3a = c2 * ca - s2 * sa
          const s3a = s2 * ca + c2 * sa
          const c5a = c3a * c2 - s3a * s2
          const s5a = s3a * c2 + c3a * s2
          const c7a = c5a * c2 - s5a * s2
          const s7a = s5a * c2 + c5a * s2
          const wob = 1 + s3a * c3 + c3a * s3 + s5a * c5 + c5a * s5 + c7a * c7 - s7a * s7
          let x = mx + RX * wob * ca
          let y = (calmStyle ? myM : my) + RY * wob * sa
          // calm: the line bent over the face's form, outward from the arches' middle, between the two faces as they change
          // the root's sway: none on or near the person, growing out into the background
          let rootHere = 0
          let rootEnds = 1
          if (calmStyle && goneOut <= 0) {
            const mg = OFF + swayK + relAmp + LENS_PUSH
            if ((x < -mg || y < -mg || x > w + mg || y > h + mg) && (j === 0 || px < -mg || py < -mg || px > w + mg || py > h + mg)) {
              lastHair = -1
              lastFace = -1
              lastFront = -1
              lastRoot = -1
              keep(x, y, 0, 0, 0, 0, 0)
              px = x
              py = y
              continue
            }
          }
          if (swayK > 0.5 && nA) {
            const ux = (x - fx0) * kx
            const uy = (y - fy0) * ky
            let near = 0
            if (ux >= 0 && uy >= 0 && ux < 800 && uy < 1000) {
              near = reliefAt(nA, ux, uy)
              if (fm > 0.001 && nB) near += (reliefAt(nB, ux, uy) - near) * fm
            }
            const belowS = smoothstep(CHIN, CHIN + 0.12, (y - fy0) / fb.height)
            const away = Math.max(1 - smoothstep(0.02, 0.45, near), belowS)
            const ddS = Math.sqrt(((x - fcx) * ifw) ** 2 + ((y - fcy) * ifh) ** 2) // (sqrt: Math.hypot is slow, and this runs for every point)
            // (the angle along the arch itself, so the waves never jump where the angle wraps round; and the root tapers off towards the
            // arch's ends, where the arches crowd together at the bottom)
            const ang = a0 + (j * span) / nPts
            const ends = smoothstep(0, 0.1, Math.min(j, nPts - j) / nPts)
            rootEnds = ends + (1 - ends) * landInk
            // (just behind the head the lines carry on in the
            // face's own direction and only gradually start to flow, once clear of it)
            const sw = swayK * landRun * ends * away * away * Math.max(smoothstep(0.5, 1.5, ddS), 0.7 * belowS) * (0.62 * Math.sin(2.2 * ang + ph1 + 0.35 * t) + 0.38 * Math.sin(4.9 * ang + ph2 - 0.22 * t))
            x += sw * ca
            y += sw * sa
            rootHere = away
          }
          // leaving: the root runs down, its lower parts furthest, gathering toward the middle of the page
          if (isRoot && goneOut > 0) {
            const below = Math.min(1.4, Math.max(0, (y - (fy0 + fb.height * 0.15)) / fb.height))
            y += landRun * (goneOut * RUN * below + goneOut * goneOut * SINK * 0.5)
            x += (midX - x) * GATHER * goneOut * below * landRun
          }
          if (calmStyle && goneOut > 0) {
            const mg = OFF + LENS_PUSH
            if ((x < -mg || y < -mg || x > w + mg || y > h + mg) && (j === 0 || px < -mg || py < -mg || px > w + mg || py > h + mg)) {
              lastHair = -1
              lastFace = -1
              lastFront = -1
              lastRoot = -1
              keep(x, y, 0, 0, 0, 0, 0)
              px = x
              py = y
              continue
            }
          }
          fmL = fmL0
          sculptHere = 0
          if (relAmp > 0.05 && rA) {
            const ux = (x - fx0) * kx
            const uy = (y - fy0) * ky
            if (ux >= 0 && uy >= 0 && ux < 800 && uy < 1000) {
              let rel = reliefAt(rA, ux, uy)
              if (fm > 0.001 && fm < 0.999 && rB) {
                const relB = reliefAt(rB, ux, uy)
                const sc = Math.min(1, Math.max(0, (fm - SCULPT_LAG * (1 - relB)) / (1 - SCULPT_LAG)))
                const u1 = sc - 1
                const eb = 1 + (SCULPT_OVER + 1) * u1 * u1 * u1 + SCULPT_OVER * u1 * u1
                rel += (relB - rel) * eb
                fmL = smoothstep(0.25, 0.8, sc)
                sculptHere = Math.sin(Math.PI * sc)
              } else if (fm >= 0.999 && rB) rel = reliefAt(rB, ux, uy)
              x += relAmp * rel * ca
              y += relAmp * rel * sa
            }
          }
          let lensHere = 0
          if (lensK > 0.003) {
            const lx = x - lensX
            const ly = y - lensY
            const d2 = lx * lx + ly * ly
            if (d2 < LENS_CUT2) {
              const fl = Math.exp(-d2 / LENS_2R2)
              // (a subtle hover effect that moves the face's lines in between each other): no lens bulge. Under the pointer each line slips a little along its own
              // normal, into the gap beside it, neighbours different amounts and ways (a fixed weave per line), so the lines slide in
              // between each other; a very slight swell and drift keep it alive as the pointer moves
              const slip = WEAVE * gapPx * weaveM * Math.min(1, lensK) * fl
              const push = ((LENS_PUSH * 1.65) / LENS_R) * lensK * fl
              x += slip * ca + lx * push + lensDX * fl
              y += slip * sa + ly * push + lensDY * fl
              lensHere = fl * lensK
            }
          }
          let litHere = 0
          let sheenM = 0
          const off = trace ? j - 0.5 : Math.abs(j - 0.5 - nPts / 2)
          // (streamed, while drawing: how far from the join, as a share of its side, and the share drawn)
          let offD = off
          let reachD = reach
          let unit = 1
          if (streamIn) {
            unit = j - 0.5 >= jE ? Math.max(1, nPts - jE) : Math.max(1, jE)
            offD = Math.abs(j - 0.5 - jE) / unit
            reachD = drawn
          }
          if (j > 0 && ((gap > 0 && off < gap) || offD >= reachD)) {
            lastHair = -1
            lastFace = -1
            lastFront = -1
          } else if (j > 0) {
            const v = wt > 0.002 ? light((x + px) / 2, (y + py) / 2) : 0
            const on = inside * wt
            // calm: the arch as a faint hairline while it flows in or out, softening away from the face
            if (calmStyle) {
              const dd = Math.sqrt(((x - fcx) * ifw) ** 2 + ((y - fcy) * ifh) ** 2)
              const flowing = hairK > 0.003 ? hairK * Math.min(1, Math.max(0, 1.35 - 0.7 * dd)) : 0
              // (the roots: only beyond the person, strongest where they leave the face, gone well before the edge of the section)
              // (only beyond the person while the face is there; leaving, across where it was too, and on down the page)
              const below = smoothstep(CHIN, CHIN + 0.12, ((y + py) / 2 - fy0) / fb.height)
              const hide = Math.min(1, on * 2.5) * (1 - smoothstep(0, 0.4, goneOut)) * (1 - below)
              const reach = longRoot ? 1.3 - 0.7 * dd : 1.2 - 1.1 * dd
              // (and they come up in strength as they get clear of the head, rather than switching on at its edge)
              const clear = 0.3 + 0.7 * Math.max(rootHere, goneOut)
              // (leaving, only the stretches that drew the face run on down; the flowing lines from round it (where it was, before
              // running down) fade to a whisper as the exit starts)
              const mute = 1 - 0.92 * smoothstep(0, 0.3, goneOut) * rootHere
              const root = rootK > 0.003 ? rootK * (1 - hide) * clear * mute * Math.min(1, Math.max(0, reach + 1.6 * goneOut)) : 0
              // (only beyond the person, and only while the face is shown: the body's lines and the run down keep their strength)
              const dim = 1 - ROOT_DIM * (1 - Math.min(1, on * 2.5)) * (1 - smoothstep(0, 0.35, goneOut))
              const ra = alpha * (1.9 * root * dim * (1 - landInk) + (rootK > 0.003 ? landInk : 0)) * rootEnds
              if (ra > 0.004) {
                const rb = Math.min(ROOT_BUCKETS - 1, Math.floor((ra / 0.6) * ROOT_BUCKETS))
                if (rb !== lastRoot) rootInk[rb].moveTo(px, py)
                rootInk[rb].lineTo(x, y)
                lastRoot = rb
              } else lastRoot = -1
              const a = alpha * 1.9 * flowing
              if (a > 0.004) {
                const hb = Math.min(HAIR_BUCKETS - 1, Math.floor((a / 0.6) * HAIR_BUCKETS))
                if (hb !== lastHair) hairInk[hb].moveTo(px, py)
                hairInk[hb].lineTo(x, y)
                lastHair = hb
              } else lastHair = -1
            }
            if (on < 0.04 && calmStyle) {
              lastFace = -1
            } else if (on < 0.04) {
              // beyond the person: the field's line, running on from the face and fading into the dark
              const d = Math.sqrt(((x - fcx) / (fb.width * 0.95)) ** 2 + ((y - fcy) / (fb.height * 0.75)) ** 2)
              const away = Math.min(1, Math.max(0, 1.25 - 0.8 * d))
              // (the field's own small rings stay hidden until the arches' middle has moved back up from the chest, so no circles show there)
              const leadCore = lead ? core + (1 - core) * smoothstep(0.6, 1, 1 - e) : 1
              const a = alpha * (1 + ((lead ? 0.62 : 0.62 * e) * away * core - 1) * wt) * leadCore
              lastFace = -1
              if (a > 0.004) {
                const hb = Math.min(HAIR_BUCKETS - 1, Math.floor((a / 0.6) * HAIR_BUCKETS))
                if (hb !== lastHair) hairInk[hb].moveTo(px, py)
                hairInk[hb].lineTo(x, y)
                lastHair = hb
              } else lastHair = -1
            } else {
              // across the person: the page's even hairline, as bright as the light on the face there
              // (the neck is brighter): the neck, under the chin (both portraits
              // are matched on the head, chin at about 705 of 1000), catches more light, and a little even where the photo is in shadow
              const nu = ((x + px) / 2 - fx0) * kx - NECK_X
              const nv = ((y + py) / 2 - fy0) * ky - NECK_Y
              const neck = Math.exp(-(nu * nu) / (2 * NECK_RX * NECK_RX) - (nv * nv) / (2 * NECK_RY * NECK_RY))
              const base = Math.min(1, inside * 1.4) * Math.min(1, on * 1.6) * part * litK
              const lit = (Math.pow(v * Math.min(1, inside * 1.4), FACE_GAMMA) * Math.min(1, on * 1.6) * part * litK * (1 + NECK_LIFT * neck) + NECK_FLOOR * neck * base) * (1 + SCULPT_GLINT * sculptHere) * (1 - LENS_DIM * lensHere)
              litHere = lit
              sheenM = gM * Math.min(1, on * 1.6) * part
              if (!calmStyle) lastHair = -1
              if (lit > (calmStyle ? 0.012 : 0.03)) {
                const bk = Math.min(FACE_BUCKETS - 1, Math.max(0, Math.floor(lit * FACE_BUCKETS)))
                if (bk !== lastFace) faceInk[bk].moveTo(px, py)
                faceInk[bk].lineTo(x, y)
                lastFace = bk
              } else lastFace = -1
            }
            // a light at each end of a line being drawn on (just inside its reach) or off (just outside its gap)
            // (the lights at retreating ends are shorter and softer: many end together at the shoulders)
            const drawing = reachD < Infinity
            const toFront = drawing ? (reachD - offD) * unit : gap > 0 ? off - gap : -1
            const len = drawing ? FRONT : FRONT * 0.5
            if (toFront >= 0 && toFront < len) {
              const fb3 = Math.min(2, Math.floor((1 - toFront / len) * 3)) + (drawing ? 0 : 3)
              if (fb3 !== lastFront) frontInk[fb3].moveTo(px, py)
              frontInk[fb3].lineTo(x, y)
              lastFront = fb3
            } else lastFront = -1
          }
          keep(x, y, litHere, sheenM, gU, gT, gO)
          px = x
          py = y
        }
        arcLen.push(ptN - arcStart[arcStart.length - 1])
      }
      // step 1: the lot's rings and the strands running down from them to the arches over the head
      if (arrive < 1 && !calmStyle) {
        const lot = pt.lotScale ?? 0.15
        for (let k = 0; k < STRANDS; k++) {
          const t0 = go(k)
          // how much of the ring has unwound (pen style: all of them at the start, into the pen's one line)
          const away = penStyle ? Math.min(1, Math.max(0, (arrive - 0.015 * k) / 0.2)) : Math.min(1, Math.max(0, (arrive - t0) / (TRAVEL * 0.55)))
          const head = Math.min(1, Math.max(0, (arrive - t0) / TRAVEL))
          const tail = Math.min(1, Math.max(0, (arrive - t0 - TRAVEL * 0.7) / (TRAVEL * 0.3)))
          // the ring on the lot (the field's ring k, at the lot's size), unwinding from its foot
          const rr = (30 + k * step) * lot
          const kk = k + (still ? 0 : t * (0.11 + k * 0.004))
          const w3 = 0.08 * Math.cos(kk * 0.7)
          const RXk = rr * 1.35 * scale
          const RYk = rr * 0.82 * scale
          const left = 1 - away
          if (left > 0.002) {
            const steps = Math.max(12, Math.ceil(48 * left))
            for (let s = 0; s <= steps; s++) {
              const a = Math.PI / 2 + (s / steps) * left * Math.PI * 2
              const wb = 1 + w3 * Math.sin(3 * a)
              const x = c0x + RXk * wb * Math.cos(a)
              const y = c0y + RYk * wb * Math.sin(a)
              if (s === 0) strandInk.moveTo(x, y)
              else strandInk.lineTo(x, y)
            }
          }
          if (head <= tail || stream || penStyle) continue
          // the strand: from the ring's foot down to the top of its arch, a smooth curve coming in from above
          const fx = c0x
          const fy = c0y + RYk * (1 + w3 * Math.sin(1.5 * Math.PI))
          const m = landOn(k)
          const ex = apexX[m] ?? mx1
          const ey = apexY[m] ?? my1
          const side = (k - (STRANDS - 1) / 2) * 16
          const ddy = ey - fy
          const p1x = fx + side
          const p1y = fy + ddy * 0.45
          const p2x = ex + side * 0.5
          const p2y = ey - Math.max(40, ddy * 0.35)
          const at = (u: number): [number, number] => {
            const v = 1 - u
            return [
              v * v * v * fx + 3 * v * v * u * p1x + 3 * v * u * u * p2x + u * u * u * ex,
              v * v * v * fy + 3 * v * v * u * p1y + 3 * v * u * u * p2y + u * u * u * ey,
            ]
          }
          const STEPS = 48
          const tipFrom = Math.max(tail, head - 0.1)
          for (let s = 0; s <= STEPS; s++) {
            const u = tail + ((head - tail) * s) / STEPS
            const [x, y] = at(u)
            if (s === 0) strandInk.moveTo(x, y)
            else strandInk.lineTo(x, y)
          }
          // the light at its tip
          if (head < 1) {
            for (let s = 0; s <= 12; s++) {
              const u = tipFrom + ((head - tipFrom) * s) / 12
              const [x, y] = at(u)
              if (s === 0) strandTips.moveTo(x, y)
              else strandTips.lineTo(x, y)
            }
          }
        }
      }
      // the pen drawing: the line from the lot to where the pen starts, then the strokes up to where the pen is, from where it
      // has taken them back; a short lit stretch at the pen's tip
      const pen = penStyle ? pt.pen : undefined
      const strokes = pen ? pen.paths[Math.max(0, Math.min(pen.paths.length - 1, Math.round(pen.face)))] : undefined
      if (pen && strokes && strokes.length) {
        const X = (x: number) => fx0 + x / kx
        const Y = (y: number) => fy0 + y / ky
        const TIP = 26 // the lit stretch at the tip (px)
        const tip: number[] = [] // the points of the stretch behind the tip
        // the line from the lot: out from the lot, curving down to the pen's first point, and taken up into it as the pen draws
        const lead = Math.min(1, Math.max(0, pen.lead))
        if (lead > 0 && lead < 1) {
          const ex = X(strokes[0].pts[0])
          const ey = Y(strokes[0].pts[1])
          const c1x = c0x + (ex - c0x) * 0.1
          const c1y = c0y + (ey - c0y) * 0.65
          const c2x = ex - (ex - c0x) * 0.3
          const c2y = ey + 6 // (arriving level, so it runs on into the outline without a kink)
          const hd = Math.min(1, lead * 1.6)
          const tl = Math.max(0, (lead - 0.55) / 0.45)
          const N = 40
          for (let n = 0; n <= N; n++) {
            const u = tl + ((hd - tl) * n) / N
            const v = 1 - u
            const x = v * v * v * c0x + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * ex
            const y = v * v * v * c0y + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * ey
            if (n === 0) penInk.moveTo(x, y)
            else penInk.lineTo(x, y)
            if (hd < 1 && n > N - 6) tip.push(x, y)
          }
        }
        // the strokes: the pen's way through all of them (each lift of the pen counts as a short pause)
        const LIFT = 60
        let total = LIFT * (strokes.length - 1)
        for (const st of strokes) for (let i = 2; i < st.pts.length; i += 2) total += Math.hypot(st.pts[i] - st.pts[i - 2], st.pts[i + 1] - st.pts[i - 1])
        const head = Math.min(1, Math.max(0, pen.draw)) * total
        const tail = Math.min(1, Math.max(0, pen.erase)) * total
        let at = 0
        for (let si = 0; si < strokes.length && at <= head; si++) {
          const st = strokes[si].pts
          let started = false
          for (let i = 0; i < st.length; i += 2) {
            if (i > 0) at += Math.hypot(st[i] - st[i - 2], st[i + 1] - st[i - 1])
            if (at > head) break
            if (at < tail) continue
            const x = X(st[i])
            const y = Y(st[i + 1])
            if (!started) {
              penInk.moveTo(x, y)
              started = true
            } else penInk.lineTo(x, y)
            if (head < total && head - at < TIP) tip.push(x, y)
          }
          at += LIFT
        }
        for (let i = 0; i + 1 < tip.length; i += 2) {
          if (i === 0) penTip.moveTo(tip[i], tip[i + 1])
          else penTip.lineTo(tip[i], tip[i + 1])
        }
      }
      shown(true)
    }
    // the portrait's lines, as worked out, and the lights that run along them (step 2, drawn every frame from the kept points)
    const strokePortrait = (wt: number, tNowSheen: number) => {
      ctx.strokeStyle = color
      ctx.lineWidth = HAIR_LINE
      for (let b = 0; b < HAIR_BUCKETS; b++) {
        ctx.globalAlpha = ((b + 0.5) / HAIR_BUCKETS) * 0.6 * portraitFill
        ctx.stroke(hairInk[b])
      }
      ctx.lineWidth = ROOT_LINE
      ctx.strokeStyle = ink
      for (let b = 0; b < ROOT_BUCKETS; b++) {
        ctx.globalAlpha = ((b + 0.5) / ROOT_BUCKETS) * 0.6
        ctx.stroke(rootInk[b])
      }
      ctx.strokeStyle = color
      // the lot's rings and the strands, in the field's line; the streamed lines on their way in
      ctx.globalAlpha = 0.55
      ctx.stroke(strandInk)
      ctx.globalAlpha = 0.42
      ctx.stroke(leadInk)
      const L = portraitLight
      const lightOn = L ? Math.min(1, Math.max(0, L.on)) : 0
      if (wt > 0.002) {
        ctx.strokeStyle = ink
        ctx.lineWidth = FACE_LINE
        // (while the lights run, the rest of the face sits a little darker, so the lit parts stand out)
        const base = 1 - 0.28 * lightOn * (sheenOn ? 1 : 0)
        for (let b = 0; b < FACE_BUCKETS; b++) {
          // (face only, the photo's own light gives the face detail and contour: like an engraving, the line
          // thickens where the face is lit and thins in shadow, so the light itself shapes the face)
          if (portraitEngrave) ctx.lineWidth = FACE_LINE * (0.45 + 1.25 * Math.pow((b + 0.5) / FACE_BUCKETS, 1.2))
          // (engraved: the faintest lines fade right out instead of ending on a step)
          const lv = (b + 0.5) / FACE_BUCKETS
          ctx.globalAlpha = Math.min(1, ((portraitEngrave ? 0.06 * Math.min(1, lv / 0.12) : 0.06) + 0.94 * lv) * base) * portraitFill
          ctx.stroke(faceInk[b])
        }
        // the chrome sheen: the features' lines a touch brighter, and a highlight sliding along each feature in turn, brow to jaw,
        // round and round; a line catches it as strongly as it lies on the feature (also over the beard's darker lines, so the jaw reads)
        if (L && sheenOn && lightOn > 0.01 && ptN) {
          const cyc = tNowSheen / SHEEN_CYCLE + 0.35 * L.y
          const phase = cyc - Math.floor(cyc)
          // per feature turn: where its highlight is along it (0 to 1, from before its start to past its end) and how strong
          const head: number[] = []
          const amp: number[] = []
          for (let o = 0; o < 8; o++) {
            let local = (phase - o * SHEEN_TURN) / SHEEN_PASS
            if (local < 0) local += 1 / SHEEN_PASS // (wrapping round the cycle)
            const on = local >= 0 && local <= 1
            head.push(local)
            amp.push(on ? Math.pow(Math.sin(Math.PI * local), 0.7) : 0)
          }
          const sheen: Path2D[] = []
          for (let k = 0; k < SHEEN_BUCKETS; k++) sheen[k] = new Path2D()
          for (let r = 0; r < arcStart.length; r++) {
            const s0 = arcStart[r]
            const n = arcLen[r]
            let last = -1
            for (let j = 1; j < n; j++) {
              const i = s0 + j
              const gm = ptM[i]
              if (gm < 0.03) {
                last = -1
                continue
              }
              const o = Math.min(7, ptO[i])
              const d = (ptU[i] - (-SHEEN_REACH + (ptT[i] + 2 * SHEEN_REACH) * head[o])) / SHEEN_CORE
              // a chrome highlight: a sharp core and a soft spill
              const hl = amp[o] * (0.85 * Math.exp(-d * d) + 0.4 * Math.exp(-((d / 2.8) ** 2)))
              const g = gm * (SHEEN_BEVEL + hl) * (0.55 + 0.45 * ptLit[i])
              if (g < 0.05) {
                last = -1
                continue
              }
              const k = Math.min(SHEEN_BUCKETS - 1, Math.floor(g * SHEEN_BUCKETS))
              if (k !== last) sheen[k].moveTo(ptX[i - 1], ptY[i - 1])
              sheen[k].lineTo(ptX[i], ptY[i])
              last = k
            }
          }
          ctx.strokeStyle = chrome
          for (let k = 0; k < SHEEN_BUCKETS; k++) {
            const lv = (k + 0.5) / SHEEN_BUCKETS
            // the brightest catch a soft glow round them, like light on polished metal
            if (lv > 0.35) {
              ctx.lineWidth = FACE_LINE * 3.8
              ctx.globalAlpha = lightOn * 0.16 * lv
              ctx.stroke(sheen[k])
            }
            ctx.lineWidth = FACE_LINE * (1.1 + 0.5 * lv)
            ctx.globalAlpha = Math.min(1, lightOn * (0.3 + 0.9 * lv))
            ctx.stroke(sheen[k])
          }
        }
      }
      // the lights at the ends of lines being drawn on or off, and at the strands' tips (steps 1 and 4): bright, with a soft halo
      ctx.strokeStyle = ink
      for (let b = 0; b < 6; b++) {
        const soft = b < 3 ? 1 : 0.45
        const lv = b % 3
        ctx.lineWidth = FACE_LINE * 3
        ctx.globalAlpha = (0.06 + 0.05 * lv) * soft
        ctx.stroke(frontInk[b])
        ctx.lineWidth = FACE_LINE * 1.1
        ctx.globalAlpha = (0.45 + 0.27 * lv) * soft
        ctx.stroke(frontInk[b])
      }
      ctx.lineWidth = FACE_LINE * 3
      ctx.globalAlpha = 0.14
      ctx.stroke(strandTips)
      ctx.lineWidth = FACE_LINE * 1.2
      ctx.globalAlpha = 0.95
      ctx.stroke(strandTips)
      // the pen drawing: one even line, a little stronger than the face's own, and its lit tip
      ctx.lineWidth = PEN_LINE
      ctx.globalAlpha = 0.95
      ctx.stroke(penInk)
      ctx.lineWidth = PEN_LINE * 3.2
      ctx.globalAlpha = 0.16
      ctx.stroke(penTip)
      ctx.lineWidth = PEN_LINE * 1.25
      ctx.globalAlpha = 1
      ctx.stroke(penTip)
      ctx.strokeStyle = color
      ctx.globalAlpha = 1
    }

    const draw = (now: number) => {
      const t = (now - start) / 1000
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000))
      prev = now

      // ease the pointer's position; the pull's target is 1 while the pointer moves inside, fading smoothly to 0 between 0.5 s and
      // 2.2 s after it stops (or right away when it leaves), and the pull follows it on a gentle spring
      // (a little slow, so the lines follow it as if through liquid, but close enough to stay responsive)
      const ease = 1 - Math.exp(-dt * 5.5)
      m.x += (m.tx - m.x) * ease
      m.y += (m.ty - m.y) * ease
      // the ripples' strength: from the eased pointer's speed, every frame, rising gently and dying away slowly
      const ivx = m.px < -9000 ? 0 : (m.x - m.px) / dt
      const ivy = m.px < -9000 ? 0 : (m.y - m.py) / dt
      const vel = Math.sqrt(ivx * ivx + ivy * ivy)
      m.px = m.x
      m.py = m.y
      // the velocity, eased (rising gently, dying away slowly, so the lines drift back rather than snap)
      const ve = 1 - Math.exp(-dt * (ivx * ivx + ivy * ivy > m.vx * m.vx + m.vy * m.vy ? 3 : 1.4))
      m.vx += (ivx - m.vx) * ve
      m.vy += (ivy - m.vy) * ve
      const want = m.inside ? Math.min(1, vel / 1400) : 0
      const idle = (now - lastMove) / 1000
      const target = m.inside ? 1 - 0.65 * smoothstep(0.5, 2.6, idle) : 0
      ;[m.pull, m.pullV] = spring(m.pull, m.pullV, target, target > m.pull ? 5 : 2.6, dt)
      m.energy += (want - m.energy) * (1 - Math.exp(-dt * (want > m.energy ? 3 : 1.1)))

      // the depth parallax: the pointer's place on the canvas, eased slowly; and whatever the page is driving
      const ptx = parallax && m.inside && w ? m.x / w - 0.5 : 0
      const pty = parallax && m.inside && h ? m.y / h - 0.5 : 0
      const pe = 1 - Math.exp(-dt * 1.6)
      pp.x += (ptx - pp.x) * pe
      pp.y += (pty - pp.y) * pe
      // drive.on = 0: the field is hidden; skip the drawing (and draw fresh when it shows again)
      if (drive && drive.on === 0) {
        // and nothing left behind (otherwise a field switched off keeps its last frame on screen, over the sections below)
        if (!blank) {
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          blank = true
        }
        dirty = true
        return
      }
      blank = false
      const drv = drive
        ? `${drive.x.toFixed(2)} ${drive.y.toFixed(2)} ${drive.swell.toFixed(4)} ${(drive.fall ?? 0).toFixed(2)} ${(drive.mix ?? 0).toFixed(4)} ${(drive.pencil ?? 0).toFixed(4)} ${(drive.hush ?? 0).toFixed(3)} ${drive.morph ? `${drive.morph.m.toFixed(4)} ${drive.morph.fade.toFixed(3)} ${drive.morph.face}` : ''} ${drive.portrait ? `${drive.portrait.rise.toFixed(4)} ${drive.portrait.weight.toFixed(4)} ${drive.portrait.face.toFixed(4)} ${drive.portrait.maps.length} ${(drive.portrait.arrive ?? 1).toFixed(4)} ${(drive.portrait.undraw ?? 0).toFixed(4)} ${(drive.portrait.light?.y ?? 0).toFixed(3)} ${(drive.portrait.light?.on ?? 0).toFixed(3)}` : ''}`
        : ''
      const driving = drv !== lastDrive || Math.abs(ptx - pp.x) + Math.abs(pty - pp.y) > 0.0005
      lastDrive = drv
      const interacting = m.pull > 0.003 || m.energy > 0.003 || Math.abs(m.pullV) > 0.003 || Math.abs(m.vx) + Math.abs(m.vy) > 2 || driving
      // the whole pattern wanders slowly, and a swell rolls outward through the rings like a slow tide (not when rooted on an element)
      const wx = still || rootSel.length ? 0 : 34 * Math.sin(t * 0.13) + 14 * Math.sin(t * 0.31 + 1.7)
      const wy = still || rootSel.length ? 0 : 22 * Math.cos(t * 0.11) + 10 * Math.sin(t * 0.27)
      // the root: the element's middle (a little above it: a face's centre is above its frame's), in canvas px
      let rootX = NaN
      let rootY = NaN
      let bX = NaN // the second root (where the pencil lines go), when there are two
      let bY = NaN
      if (rootSel.length) {
        const cr = canvas.getBoundingClientRect()
        const at = rootSel.map((sel, k) => {
          rootEls[k] ??= document.querySelector(sel)
          const el = rootEls[k]
          if (!el) return null
          const er = el.getBoundingClientRect()
          // a little above the middle (a face's centre is above its frame's), unless the element says where (data-root-y, e.g. the
          // hero's mark, at its middle)
          const fy = Number((el as HTMLElement).dataset?.rootY) || 0.42
          return [er.left + er.width / 2 - cr.left, er.top + er.height * fy - cr.top]
        })
        const mix = Math.min(1, Math.max(0, drive?.mix ?? 0))
        // a thread through several places: the leg says which pair the lines are between, the first and the next
        const L = Math.min(Math.max(0, at.length - 2), Math.max(0, Math.floor(drive?.leg ?? 0)))
        const a = at[L]
        const b = at[L + 1] ?? a
        if (a && at[L + 1]) [bX, bY] = at[L + 1] as number[]
        if (a && b) {
          rootX = a[0] + (b[0] - a[0]) * mix
          rootY = a[1] + (b[1] - a[1]) * mix
        } else if (a || b) {
          ;[rootX, rootY] = (a ?? b) as number[]
        }
      }
      // scrolling with nothing interacting: keep the frame (the layer moves with the page; the drift can wait a moment)
      if (!dirty && !interacting && now - lastScroll < 220 && t > 2) return
      dirty = false

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.strokeStyle = color
      // round ends and corners, so no cracks show in the lines: a line drawn in pieces (its soft tail, its
      // light, a face's arcs) left a thin wedge of gap between square ends wherever it curved
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      const R = Math.max(140, Math.min(w, h) * 0.26) // the bulge's reach (px)
      const twoR2 = 2 * R * R
      // (no jitter: the push is in proportion to the distance from the pointer, on the bell: nothing at the pointer, most at one
      // reach, so a line the pointer crosses bends round smoothly instead of flipping from one side to the other)
      const bulge = (30 * 1.65 * Math.max(0, m.pull)) / R
      // the drift along the pointer's movement, at most DRAG_MAX of the reach
      let dgx = m.vx * DRAG_T
      let dgy = m.vy * DRAG_T
      const dgl = Math.sqrt(dgx * dgx + dgy * dgy)
      if (dgl > DRAG_MAX * R) {
        dgx *= (DRAG_MAX * R) / dgl
        dgy *= (DRAG_MAX * R) / dgl
      }
      const sx = 1.35 * scale
      const sy = 0.82 * scale

      // the river (a wide, flowing river that connects to the page's sections and flows around them):
      // once a frame, for every height between the two roots, where the river's middle runs and how wide it may be. It is narrow where
      // it leaves the first root and where it reaches the second, and swells out in the open space between; wherever one of the page's
      // blocks (the avoid list: text, headings, buttons) sits beside it, it bends away and narrows to pass it. Every line keeps its own
      // place across the river, so they never cross
      const RIVER_STEP = 8
      let riverTop = 0
      let riverC: Float32Array | null = null
      let riverW: Float32Array | null = null
      let riverD: Float32Array | null = null // the sideways shift at each height, applied to everything drawn
      if (drive && (drive.pencil ?? 0) > 0.0005 && !Number.isNaN(bX) && !Number.isNaN(rootX)) {
        const cr = canvas.getBoundingClientRect()
        const blocks: { l: number; r: number; t: number; b: number }[] = []
        for (const sel of avoid ?? [])
          for (const el of document.querySelectorAll<HTMLElement>(sel)) {
            const r = el.getBoundingClientRect()
            if (r.width < 2 || r.height < 2 || r.bottom < cr.top - 300 || r.top > cr.bottom + 300) continue
            const cs = getComputedStyle(el)
            if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) continue
            blocks.push({ l: r.left - cr.left, r: r.right - cr.left, t: r.top - cr.top, b: r.bottom - cr.top })
          }
        const y0 = Math.min(rootY, bY) - 260
        const y1 = Math.max(rootY, bY) + 260
        const n = Math.max(2, Math.ceil((y1 - y0) / RIVER_STEP) + 1)
        riverTop = y0
        riverC = new Float32Array(n)
        riverW = new Float32Array(n)
        riverD = new Float32Array(n)
        // the shift is there only while the lines travel: none while they are still rings round the first place, none once they are rings
        // round the second (so a hand-over never jumps), and it grows in and fades out smoothly between
        const pc = drive.pencil ?? 0
        const travel = smoothstep(0, 0.22, pc) * (1 - smoothstep(0.78, 1, pc))
        const half = Math.ceil(rings / 2)
        const narrow = 18 * half // the ribbon's own spacing where it leaves and arrives (18 px between lines)
        // at its widest (spread: the page can hold a stretch together as a tight ribbon, so the lines from the map don't wander apart)
        const wide = Math.max(narrow, Math.min(w * 0.2, 46 * half) * (drive.spread ?? 1))
        const PAD = 36 // clear space kept beside a block
        const FEATHER = 140 // how far above and below a block the river starts to give way
        for (let k = 0; k < n; k++) {
          const y = y0 + k * RIVER_STEP
          const f = Math.min(1, Math.max(0, (y - rootY) / Math.max(1, bY - rootY)))
          // each hand-off takes its own route (alike, but each different): a bow (bend) and an
          // S (s), as parts of the canvas width, set per hand-off by the page
          const c0 = rootX + (bX - rootX) * (f * f * (3 - 2 * f))
          // the route and the bends round the page's blocks are not built into the lines (with a big bow, lines leaving their
          // rings had to cut across the others). The lines are built as one straight, centred ribbon, which never crosses itself, and the
          // whole picture is then shifted sideways by the same amount at each height: a shift like that can't make two lines meet
          const c = c0 + w * ((drive.bend ?? 0) * Math.sin(Math.PI * f) + (drive.s ?? 0) * Math.sin(2 * Math.PI * f))
          const want = narrow + (wide - narrow) * Math.pow(Math.sin(Math.PI * f), 1.1)
          let lo = 14
          let hi = w - 14
          for (const o of blocks) {
            const d = y < o.t ? o.t - y : y > o.b ? y - o.b : 0
            const give = 1 - smoothstep(0, FEATHER, d)
            if (give <= 0) continue
            if ((o.l + o.r) / 2 < c) lo = Math.max(lo, lo + (o.r + PAD - lo) * give)
            else hi = Math.min(hi, hi - (hi - (o.l - PAD)) * give)
          }
          const hw = Math.max(narrow * 0.6, Math.min(want, (hi - lo) / 2))
          riverW[k] = hw
          riverC[k] = c0
          // the shift: to the route's centre, moved clear of any block beside it; none where the rings sit at either end
          const placed = Math.min(Math.max(c, lo + hw), Math.max(lo + hw, hi - hw))
          riverD[k] = (placed - c0) * travel * Math.pow(Math.sin(Math.PI * f), 0.6)
        }
        // soften the bends (a few passes of a small average), so the river curves round a block rather than stepping
        for (let pass = 0; pass < 4; pass++)
          for (const arr of [riverC, riverW, riverD]) {
            let prev = arr[0]
            for (let k = 1; k < n - 1; k++) {
              const cur = arr[k]
              arr[k] = (prev + 2 * cur + arr[k + 1]) / 4
              prev = cur
            }
          }
      }
      // the lines' fixed points (the pointer never moves them): where they meet the
      // page's marks (the roots), the warp fades to nothing within PIN px, so the lines stay attached there
      const PIN = 80
      const pins: number[] = []
      if (!Number.isNaN(rootX)) pins.push(rootX, rootY)
      if (!Number.isNaN(bX)) pins.push(bX, bY)
      const pinAt = (x: number, y: number) => {
        let p = 1
        for (let k = 0; k < pins.length; k += 2) {
          const ex = x - pins[k]
          const ey = y - pins[k + 1]
          p *= 1 - Math.exp(-(ex * ex + ey * ey) / (2 * PIN * PIN))
        }
        return p
      }
      // the pointer's warp, for every line: pushed softly away on a
      // wide bell (in proportion to the distance, so nothing flips at the pointer) and carried a little along with its movement
      const warpOn = interacting && m.x > -9000
      const warpPts = (arr: number[]) => {
        if (!warpOn) return
        for (let q = 0; q < arr.length; q += 2) {
          const dx = arr[q] - m.x
          const dy = arr[q + 1] - m.y
          const d2 = dx * dx + dy * dy
          if (d2 >= 9 * twoR2) continue
          const g = Math.exp(-d2 / twoR2) * pinAt(arr[q], arr[q + 1])
          arr[q] += dx * bulge * g + dgx * g
          arr[q + 1] += dy * bulge * g + dgy * g
        }
      }
      const riverAt = (arr: Float32Array, y: number) => {
        const x = Math.min(arr.length - 1.001, Math.max(0, (y - riverTop) / RIVER_STEP))
        const k = Math.floor(x)
        return arr[k] + (arr[k + 1] - arr[k]) * (x - k)
      }

      // the founders' faces in the rings: while they are up, every ring of the field is drawn with them (below);
      // only round a settled place (no lines travelling)
      const pt = drive?.portrait
      // (also while the face is still being drawn on by the strands arriving from the map, alongside those strands)
      const portraitArriving = !!pt && (pt.arrive ?? 1) < 0.9999
      const portraitOn = !!(
        pt &&
        pt.rise > 0.001 &&
        (((drive?.pencil ?? 0) <= 0.0005 && (drive?.aScale ?? 1) >= 0.99) || portraitArriving) &&
        !Number.isNaN(rootX) &&
        rings > 1
      )

      for (let i = 0; i < rings; i++) {
        if (portraitOn) continue // every ring is drawn by the portrait then (below), the lot's rings and the strands too while they arrive
        // the opening: rings appear one after another
        const reveal = still ? 1 : Math.min(1, Math.max(0, (t - 0.05 * i) / 1.3))
        if (reveal <= 0) continue
        const major = i % 5 === 4
        ctx.strokeStyle = color
        // depth: 0 for the innermost ring, 1 for the outermost
        const depth = rings > 1 ? Math.pow(i / (rings - 1), 1.4) : 0
        // a driven field (the founders' field) draws the rings nearest the face a little stronger, so the head is framed by them,
        // fading out to the usual weight at the outer rings
        const near = drive ? 1 + 0.75 * Math.pow(1 - i / Math.max(1, rings - 1), 1.5) : 1
        // hush: the three rings nearest the face give way while the face's drawing takes them over (they become its lines)
        const hush = i < 3 ? Math.min(1, Math.max(0, drive?.hush ?? 0)) : 0
        ctx.globalAlpha = Math.min(0.9, (major ? 0.55 : 0.32) * near) * (1 - Math.pow(1 - reveal, 3)) * (1 - hush)
        ctx.lineWidth = (major ? 1.1 : 0.6) * (drive ? 1 + 0.35 * (near - 1) : 1)
        ctx.beginPath()
        const swell = drive ? 1 + drive.swell * (0.25 + 0.75 * depth) : 1
        const r0 = (30 + i * step + (still ? 0 : 7 * Math.sin(i * 0.85 - t * 0.55))) * swell
        // the slow breathing: each ring's phases drift at its own pace; sin(n·a + p) = sin(n·a)cos(p) + cos(n·a)sin(p)
        const k = i + (still ? 0 : t * (0.11 + i * 0.004))
        const p3 = k * 0.7
        const p5 = -k * 1.3
        const p7 = k * 0.4
        const c3 = 0.08 * Math.cos(p3)
        const s3 = 0.08 * Math.sin(p3)
        const c5 = 0.05 * Math.cos(p5)
        const s5 = 0.05 * Math.sin(p5)
        const c7 = 0.03 * Math.cos(p7)
        const s7 = 0.03 * Math.sin(p7)
        const ccx = (Number.isNaN(rootX) ? ox + (cx + wx) * scale : rootX) + depth * (-pp.x * parallax + (drive?.x ?? 0))
        // fall: the whole set travels down (or up) together, as the page drives it (the lines flow down with the scroll)
        const ccy =
          (Number.isNaN(rootY) ? oy + (cy + wy) * scale : rootY) + depth * (-pp.y * parallax * 0.7 + (drive?.y ?? 0)) + (drive?.fall ?? 0)
        // the snake (the bottom section's lines are not there yet: the lines leave the top and slither down, their tails getting shorter,
        // until they form the bottom section's lines): each ring is one line that comes
        // loose and slithers down the page. Its path: round its own ring (ending at the ring's foot), down the page, round the new ring
        // at the second root. What shows is a stretch of that path: at 0 the whole first ring, at 1 the whole new ring; between, the tail
        // leaves the top ring (which gets shorter) while the head travels down and coils into the new ring. drive.pencil runs 0 to 1
        const pencil = Math.max(0, drive?.pencil ?? 0)
        if (pencil > 0.0005 && !Number.isNaN(bX)) {
          // the order: no line ever crosses another. The rings are nested
          // loops, so one order works. Leaving the face, the outermost ring goes first and each unwinds ahead of the next one inside it (a
          // line from inside would otherwise cut through the rings still round it). All of them become the ribbon, bare strands side by
          // side. Then at the phone the innermost ring forms first and each next one forms round it, so a new ring never cuts through
          // one already there. The rings keep their size throughout (a ring that shrank would pass through the rings inside it)
          const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))
          // drive.stagger: a larger step opens the rings one at a time, each quickly, instead of all of them partly at once (which
          // breaks the lines too soon and leaves open areas throughout)
          const STEP = Math.min(0.1, Math.max(0.02, drive?.stagger ?? 0.07))
          const span = 1 - (rings - 1) * STEP
          const p1 = ease((Math.min(1, pencil * 2) - (rings - 1 - i) * STEP) / span)
          const p2 = ease((Math.max(0, pencil * 2 - 1) - i * STEP) / span)
          const prog = (p1 + p2) / 2
          // tint (so the lines coming down from the map can be seen over it): travelling lines in
          // a colour of their own (the measured lot's), stronger, turning back to the field's grey as they settle into rings
          if (drive?.tint && prog > 0.001) {
            const k = 1 - smoothstep(0.7, 1, prog)
            const base = (color.match(/[\d.]+/g) ?? ['111', '115', '105']).map(Number)
            const mixc = [0, 1, 2].map((c) => Math.round(base[c] + (drive.tint![c] - base[c]) * k))
            void mixc // (no colour of its own; over the map the reveal layer brings back the photograph's colour)
            ctx.globalAlpha = Math.min(1, ctx.globalAlpha * (1 + 1.4 * k))
          }
          // the first place's ring size: 0 makes it a point the lines grow out of (the measured lot, stage 4)
          const kA = Math.max(0.002, drive?.aScale ?? 1)
          // the new ring's size: 0 makes the second place a point, where the lines pour in and end (the pause's hairline)
          const kB = Math.max(0.002, drive?.bScale ?? 1)
          // the new rings sit where the page's drift will hold them, so a hand-over to the next leg (drawn as ordinary rings) does not jump
          const bcx = bX + depth * (-pp.x * parallax + (drive?.x ?? 0))
          const bcy = bY + depth * (-pp.y * parallax * 0.7 + (drive?.y ?? 0))
          const ringAt = (x0: number, y0: number, j: number, k = 1) => {
            const jj = ((j % POINTS) + POINTS) % POINTS
            const wob = 1 + S3[jj] * c3 + C3[jj] * s3 + S5[jj] * c5 + C5[jj] * s5 + C7[jj] * c7 - S7[jj] * s7
            return [x0 + r0 * k * sx * wob * COS[jj], y0 + r0 * k * sy * wob * SIN[jj]]
          }
          // each line leaves its ring from its own side, near the bottom (nested: inner rings near the middle, outer ones further out)
          const side = i % 2 ? 1 : -1 // -1: the left half of the ribbon, 1: the right
          // the foot well round the ring's lower side, where the ring is already curving down and in: the line flows straight on into
          // the ribbon (from the very bottom it would have to hook back on itself)
          const lean = -side * (0.62 + 0.18 * (rings > 1 ? i / (rings - 1) : 0))
          const jFoot = Math.round(POINTS / 4 + (POINTS * lean) / (2 * Math.PI))
          const jHead = Math.round((3 * POINTS) / 4 - (POINTS * lean * 0.7) / (2 * Math.PI))
          // which way round each line runs: so it leaves its ring heading in toward the ribbon, and joins the new ring heading out of it
          const dir = side < 0 ? -1 : 1
          const pts: number[] = []
          // round its own ring, ending at the foot
          // from the foot itself, all the way round back to it (starting two steps on would leave a crack at every ring's
          // foot the moment the lines began to travel)
          for (let j = 0; j <= POINTS; j += 2) pts.push(...ringAt(ccx, ccy, jFoot + dir * j, kA))
          const nA = pts.length
          const [ax, ay] = ringAt(ccx, ccy, jFoot, kA)
          const [ex, ey] = ringAt(bcx, bcy, jHead, kB)
          // down the page: the line leaves its ring along the ring's own curve and joins the new ring the same way, so there is
          // no corner at either end; and a slow wave runs along it, travelling down as you scroll, so the strand slithers rather than drops
          const tangent = (x0: number, y0: number, j: number, k: number) => {
            const [x1, y1] = ringAt(x0, y0, j - 1, k)
            const [x2, y2] = ringAt(x0, y0, j + 1, k)
            const l = (Math.hypot(x2 - x1, y2 - y1) || 1) * dir
            return [(x2 - x1) / l, (y2 - y1) / l]
          }
          const [tax, tay] = tangent(ccx, ccy, jFoot, kA)
          const [tbx, tby] = tangent(bcx, bcy, jHead, kB)
          // the ribbon (a tight ribbon): every line is drawn in under the face into its own lane of one narrow ribbon,
          // runs down the page inside it, and fans out of it into the new ring. Lanes: inner rings in the middle, outer rings outside, the
          // left half of the rings on the left, so no two lines cross. The ribbon's spine runs from under the face to above the phone
          const fx = Number.isNaN(rootX) ? ccx : rootX
          const fy = Number.isNaN(rootY) ? ccy : rootY
          // the line's place across the river: -1 the far left, 1 the far right; inner rings in the middle (rounds 17, 18: spaced out)
          const place = (side * (Math.floor(i / 2) + 0.5)) / Math.ceil(rings / 2)
          const tide = still ? 0 : t * 0.45
          const swayAmp = Math.min(20, Math.abs(bY - fy) * 0.02)
          // the spine at a height: eases from the face's x to the phone's, and sways in one slow wave shared by all the lanes (so they
          // move together, as one ribbon); the wave travels down as you scroll
          const spine = (y: number) => {
            const f = Math.min(1, Math.max(0, (y - fy) / Math.max(1, bY - fy)))
            const e = f * f * (3 - 2 * f)
            const env = Math.pow(Math.sin(Math.PI * f), 1.2)
            const sway = swayAmp * env * Math.sin(2 * Math.PI * (f * 1.3 - pencil * 1.6) + tide)
            if (riverC && riverW) return riverAt(riverC, y) + place * riverAt(riverW, y) + sway
            return fx + (bX - fx) * e + place * 18 * Math.ceil(rings / 2) + sway
          }
          // where the line joins the ribbon and where it leaves it: a little below its foot, and a little above its new ring
          const inY = ay + Math.max(110, Math.abs(ax - spine(ay)) * 0.45)
          const outY = ey - Math.max(110, Math.abs(ex - spine(ey)) * 0.45)
          const midY = (inY + outY) / 2
          const y1 = outY - inY > 60 ? inY : midY - 30
          const y2 = outY - inY > 60 ? outY : midY + 30
          const cub = (p0: number, p1: number, p2: number, p3: number, u: number) => {
            const v = 1 - u
            return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3
          }
          const rib: number[] = []
          // in: from the foot, along the ring's own curve, round into the lane heading down
          const s1 = spine(y1)
          // the reach along the ring's curve stops short of the lane's height, so the curve never overshoots and folds back (the big
          // outer rings have little room between their foot and the phone's rings)
          const k1 = Math.min(Math.hypot(s1 - ax, y1 - ay) * 0.5, r0 * kA * sx * 0.6, tay > 0.05 ? ((y1 - ay) * 0.75) / tay : Infinity)
          const k1b = (y1 - ay) * 0.5
          for (let q = 1; q <= 24; q++) {
            const u = q / 24
            rib.push(cub(ax, ax + tax * k1, s1 - (spine(y1 + 1) - s1) * k1b, s1, u), cub(ay, ay + tay * k1, y1 - k1b, y1, u))
          }
          // down the ribbon
          for (let q = 1; q <= 72; q++) {
            const y = y1 + ((y2 - y1) * q) / 72
            rib.push(spine(y), y)
          }
          // out: from the lane, round into the new ring along its own curve
          const s2 = spine(y2)
          const k2 = Math.min(Math.hypot(ex - s2, ey - y2) * 0.5, r0 * kB * sx * 0.6, tby > 0.05 ? ((ey - y2) * 0.75) / tby : Infinity)
          const k2b = (ey - y2) * 0.5
          for (let q = 1; q <= 24; q++) {
            const u = q / 24
            rib.push(cub(s2, s2 + (s2 - spine(y2 - 1)) * k2b, ex - tbx * k2, ex, u), cub(y2, y2 + k2b, ey - tby * k2, ey, u))
          }
          // a line with too little room to reach the ribbon and come back (the big outer rings, whose foot is close above the phone's
          // rings) glides straight down its own side instead, one smooth curve from its foot into its new ring; in between, a blend
          const wR = Math.min(1, Math.max(0, (outY - inY - 40) / 220))
          const wE = wR * wR * (3 - 2 * wR)
          // tidy (so the travelling lines don't look messy): a line with too little room to
          // join the river does not travel at all; its ring fades out where it was and the new ring fades in where it goes, so nothing
          // but the river crosses the page
          // aRings (so the lines stay inside the map's area and don't crowd it): only the first few
          // rings sit on the first place and travel; the others only fade in at the next
          const onlyB = i >= (drive?.aRings ?? 99)
          if (drive?.tidy && (wE < 0.92 || onlyB)) { // only lines fully in the river travel
            const a0 = ctx.globalAlpha
            const loop = (x0: number, y0: number, k: number, a: number) => {
              if (a < 0.01 || k < 0.05) return // (no ring of no size, which would leave a knot at the survey line's start)
              ctx.globalAlpha = a0 * a
              ctx.beginPath()
              const lp: number[] = []
              for (let j = 0; j <= POINTS; j += 2) lp.push(...ringAt(x0, y0, j, k))
              warpPts(lp)
              for (let q = 0; q < lp.length; q += 2) {
                if (q) ctx.lineTo(lp[q], lp[q + 1])
                else ctx.moveTo(lp[q], lp[q + 1])
              }
              ctx.stroke()
            }
            if (!onlyB && !drive?.aHide) loop(ccx, ccy, kA, 1 - smoothstep(0, 1, p1))
            loop(bcx, bcy, kB, smoothstep(0, 1, p2))
            continue
          }
          const kd = Math.min(Math.hypot(ex - ax, ey - ay) * 0.4, r0 * sx * 0.6)
          const nR = rib.length / 2
          for (let q = 1; q <= nR; q++) {
            const u = q / nR
            const dx = cub(ax, ax + tax * kd, ex - tbx * kd, ex, u)
            const dy = cub(ay, ay + tay * kd, ey - tby * kd, ey, u)
            pts.push(dx + (rib[(q - 1) * 2] - dx) * wE, dy + (rib[(q - 1) * 2 + 1] - dy) * wE)
          }
          const nS = pts.length
          // round the new ring
          // (with no rings at the second place (bScale 0, the survey line's
          // start) the lines no longer coil round a ring of no size, which left a knot there: they end at the point)
          if (kB > 0.05) for (let j = 2; j <= POINTS; j += 2) pts.push(...ringAt(bcx, bcy, jHead + dir * j, kB))
          warpPts(pts)
          // lengths along the path
          // (calmer, no bent shapes: the sideways shift is not applied, so nothing warps or leans; riverD is kept
          // for the record of the route the page asked for)
          void riverD
          const cum = [0]
          for (let q = 2; q < pts.length; q += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[q] - pts[q - 2], pts[q + 1] - pts[q - 1]))
          const LA = cum[nA / 2 - 1]
          const LS = cum[nS / 2 - 1] - LA
          const LB = cum[cum.length - 1] - LA - LS
          // the top section's lines disappear as they go down, and the lines themselves create the bottom section, in two stages, so the new ring never starts while the old one is still there. First half:
          // the tail eats the top ring while the head runs down the page, arriving just as the top ring is gone (one bare strand, top to
          // bottom). Second half: the tail is pulled down the strand while the head coils it into the new ring
          // aHide (the lot's own contours are used): the first place's rings are not drawn (the map's own ground contours
          // stand for them); each line grows from where it leaves them
          const tail = drive?.aHide ? LA + p2 * LS : p1 * LA + p2 * LS
          const head = LA + p1 * LS + p2 * LB
          const at = (d: number) => {
            let q = 1
            while (q < cum.length - 1 && cum[q] < d) q++
            const f = (d - cum[q - 1]) / Math.max(1e-6, cum[q] - cum[q - 1])
            return [
              pts[(q - 1) * 2] + (pts[q * 2] - pts[(q - 1) * 2]) * f,
              pts[(q - 1) * 2 + 1] + (pts[q * 2 + 1] - pts[(q - 1) * 2 + 1]) * f,
            ]
          }
          const stretch = (d0: number, d1: number, a: number) => {
            if (d1 - d0 < 0.2) return
            ctx.globalAlpha = base * a
            ctx.beginPath()
            const [x0, y0] = at(d0)
            ctx.moveTo(x0, y0)
            for (let q = 0; q < cum.length; q++) if (cum[q] > d0 && cum[q] < d1) ctx.lineTo(pts[q * 2], pts[q * 2 + 1])
            const [x1, y1] = at(d1)
            ctx.lineTo(x1, y1)
            ctx.stroke()
          }
          // soft ends: the tail thins away and the head fades in, instead of cut ends; none while the line is still a whole
          // ring, at the start and at the end
          const base = ctx.globalAlpha
          const len = head - tail
          const loose = Math.min(1, prog * 8, (1 - prog) * 8)
          const fadeT = Math.min(len * 0.4, 320) * loose
          const fadeH = Math.min(len * 0.12, 70) * loose
          const N = 6
          for (let s = 0; s < N; s++) stretch(tail + (fadeT * s) / N, tail + (fadeT * (s + 1)) / N, (s + 0.5) / N)
          stretch(tail + fadeT, head - fadeH, 1)
          for (let s = 0; s < 3; s++) stretch(head - fadeH + (fadeH * s) / 3, head - fadeH + (fadeH * (s + 1)) / 3, 1 - (s + 0.5) / 3)
          // light (subtle and sleek): a soft glint runs down each line as
          // you scroll, from its tail to its head, lifting the stretch it passes over with a faint bloom. The lines' glints follow one
          // another (each a little behind the one inside it), so light seems to pour down the ribbon. Each glint swells in and out as it
          // goes, so it never jumps; only while the line is on its way, never on the still rings
          if (loose > 0.01 && len > 40 && (drive?.glint ?? 1) > 0) {
            const ph = (((pencil * 2.2 - i * 0.06) % 1) + 1) % 1
            const env = Math.sin(Math.PI * ph) * loose
            const soft = Math.max(1, drive?.glint ?? 1) // 2: a longer, softer light
            const span = Math.min(len * 0.24 * soft, 200 * soft)
            const mid = tail + (head - tail) * ph
            const lw = ctx.lineWidth
            ctx.save()
            ctx.shadowColor = color
            ctx.shadowBlur = 10 * soft
            ctx.lineWidth = lw + 0.6
            const M = 6
            for (let s = 0; s < M; s++) {
              const d0 = mid - span / 2 + (span * s) / M
              const w = Math.sin((Math.PI * (s + 0.5)) / M)
              stretch(Math.max(tail, d0), Math.min(head, d0 + span / M), (Math.min(0.95, base * (soft > 1 ? 2.2 : 2.8)) / base) * w * env)
            }
            ctx.restore()
          }
          continue
        }
        // a first place that is a point has no rings of its own until the lines have left it
        if (drive && (drive.aScale ?? 1) < 0.01) continue
        // the field drawing a face: this ring split into arcs, each bending into a line of the face
        const mo = drive?.morph
        if (mo && (mo.m > 0.0005 || mo.fade < 0.999)) {
          const lines = mo.data[mo.face] ?? []
          morphEl ??= document.querySelector(mo.box)
          const fb = morphEl?.getBoundingClientRect()
          if (fb && fb.width) {
            const cr = canvas.getBoundingClientRect()
            const k = fb.width / 800
            const fx0 = fb.left - cr.left
            const fy0 = fb.top - cr.top
            const ringAlpha = ctx.globalAlpha
            const ringWidth = ctx.lineWidth
            const mine = lines.filter((ln) => ln.ring === i)
            // feeding into the centre and pumping: the rings go in one after another, the outermost first, each pulled in to its
            // lines, so the field pulses in toward the head
            const DELAY = 0.45
            const mRing = Math.min(1, Math.max(0, (mo.m - ((rings - 1 - i) / Math.max(1, rings - 1)) * DELAY) / (1 - DELAY)))
            mine.forEach((ln, li) => {
              // each line a little after the one before (round the ring), eased
              const raw = Math.min(1, Math.max(0, mRing * 1.3 - (li / Math.max(1, mine.length)) * 0.3))
              const e = raw * raw * (3 - 2 * raw)
              const P = ln.pts.length / 2
              // (arcs dragged straight across to their lines would cut the field into scratches): the line moves round
              // the head, never across it. First its ring contracts toward the face, still a ring (the field pumping in); then each point
              // turns round the middle of the head and settles onto its line, by angle and distance, not in a straight line
              const R: number[] = []
              const T: number[] = []
              let meanR = 0
              let meanT = 0
              for (let q = 0; q < P; q++) {
                const a = ln.a0 + ((ln.a1 - ln.a0) * q) / (P - 1)
                const wob =
                  1 + Math.sin(3 * a) * c3 + Math.cos(3 * a) * s3 + Math.sin(5 * a) * c5 + Math.cos(5 * a) * s5 + Math.cos(7 * a) * c7 - Math.sin(7 * a) * s7
                const rx = r0 * sx * wob * Math.cos(a)
                const ry = r0 * sy * wob * Math.sin(a)
                const tx = fx0 + ln.pts[q * 2] * k - ccx
                const ty = fy0 + ln.pts[q * 2 + 1] * k - ccy
                R.push(Math.atan2(ry, rx), Math.hypot(rx, ry))
                T.push(Math.atan2(ty, tx), Math.hypot(tx, ty))
                meanR += Math.hypot(rx, ry) / P
                meanT += Math.hypot(tx, ty) / P
              }
              const sm = (x: number) => {
                const c = Math.min(1, Math.max(0, x))
                return c * c * (3 - 2 * c)
              }
              const e1 = sm(e / 0.45) // the contraction
              const e2 = sm((e - 0.35) / 0.65) // the settling
              const shrink = 1 + (meanT / Math.max(1, meanR) - 1) * e1
              const pts: number[] = []
              for (let q = 0; q < P; q++) {
                const th1 = R[q * 2]
                const rho1 = R[q * 2 + 1] * shrink
                const dth = Math.atan2(Math.sin(T[q * 2] - th1), Math.cos(T[q * 2] - th1))
                const th = th1 + dth * e2
                const rho = rho1 + (T[q * 2 + 1] - rho1) * e2
                pts.push(ccx + rho * Math.cos(th), ccy + rho * Math.sin(th))
              }
              const trace = () => {
                ctx.beginPath()
                ctx.moveTo(pts[0], pts[1])
                for (let q = 1; q < P; q++) ctx.lineTo(pts[q * 2], pts[q * 2 + 1])
                ctx.stroke()
              }
              // the ring's own line, turning into the face's brighter, finer line as it bends. More pronounced but refined:
              // the ring brightens as it is drawn in, and the line catches a soft light as it forms, which settles once it is in place
              const draw = Math.min(1, ringAlpha * (1 + 1.3 * e1 * (1 - e2)))
              const flare = Math.sin(Math.PI * e2)
              ctx.lineWidth = ringWidth + (0.9 - ringWidth) * e
              ctx.strokeStyle = color
              ctx.globalAlpha = draw * (1 - e) * mo.fade
              if (ctx.globalAlpha > 0.004) trace()
              ctx.strokeStyle = ink
              ctx.globalAlpha = Math.min(1, ringAlpha + (0.95 - ringAlpha) * e) * e * mo.fade
              if (ctx.globalAlpha > 0.004) {
                if (flare > 0.02) {
                  ctx.shadowColor = ink
                  ctx.shadowBlur = 9 * flare
                }
                trace()
                ctx.shadowBlur = 0
              }
            })
            ctx.strokeStyle = color
            ctx.lineWidth = ringWidth
            ctx.globalAlpha = ringAlpha
            continue
          }
        }
        let lx = 0
        let ly = 0
        let fx = 0
        let fy = 0
        // about 8 px per piece on screen
        // a first place drawn small (the lot's own survey rings, which then unwind): the rings at that size, and in the
        // travelling colour (tint) when there is one
        const rs = drive && (drive.pencil ?? 0) <= 0.0005 ? (drive.aScale ?? 1) : 1
        if (drive?.tint && (drive.pencil ?? 0) <= 0.0005) {
          const base = (color.match(/[d.]+/g) ?? ['111', '115', '105']).map(Number)
          void base
          ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 2.4)
        }
        if (rs < 1 && (i >= (drive?.aRings ?? 99) || drive?.aHide)) continue
        const pieces = (2 * Math.PI * r0 * rs * scale * 1.1) / 8
        const stride = STRIDES.find((st) => POINTS / st >= pieces) ?? 1
        for (let j = 0; j <= POINTS; j += stride) {
          // cos(7a + p) = cos(7a)cos(p) - sin(7a)sin(p)
          const wob = 1 + S3[j] * c3 + C3[j] * s3 + S5[j] * c5 + C5[j] * s5 + C7[j] * c7 - S7[j] * s7
          let x = ccx + r0 * rs * sx * wob * COS[j]
          let y = ccy + r0 * rs * sy * wob * SIN[j]
          if (interacting) {
            const dx = x - m.x
            const dy = y - m.y
            const d2 = dx * dx + dy * dy
            if (d2 < 9 * twoR2) {
              // pushed softly away from the pointer on a wide bell, and carried a little along with its movement (no ripples)
              const g = Math.exp(-d2 / twoR2) * pinAt(x, y)
              x += dx * bulge * g + dgx * g
              y += dy * bulge * g + dgy * g
            }
          }
          // a smooth curve: through the midpoints, with each point as the control (no corners)
          if (j > 0) {
            const mx = (lx + x) / 2
            const my = (ly + y) / 2
            if (j === stride) {
              ctx.moveTo(mx, my)
              fx = mx
              fy = my
            } else ctx.quadraticCurveTo(lx, ly, mx, my)
          }
          lx = x
          ly = y
        }
        // close: the last point is the first one again; curve through it back to where the ring began
        ctx.quadraticCurveTo(lx, ly, fx, fy)
        ctx.closePath()
        ctx.stroke()
      }
      if (portraitOn && pt) {
        portraitEl ??= document.querySelector(pt.box)
        const fb = portraitEl?.getBoundingClientRect()
        if (fb && fb.width > 0 && fb.height > 0) drawPortrait(pt, fb, t, rootX, rootY + (drive?.fall ?? 0))
      }
      ctx.globalAlpha = 1
      // the colour-revealing copy (reveal): only while the lines are tinted (leaving the map)
      if (rvx && rv) {
        rvx.setTransform(1, 0, 0, 1, 0, 0)
        rvx.clearRect(0, 0, rv.width, rv.height)
        if (drive?.tint) rvx.drawImage(canvas, 0, 0)
      }
    }

    size()
    if (still) {
      draw(start + 60_000)
      const ro = new ResizeObserver(() => {
        size()
        draw(start + 60_000)
      })
      ro.observe(canvas)
      return () => ro.disconnect()
    }

    // run only while on screen and the tab is visible
    let raf = 0
    let visible = true
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      draw(now)
    }
    const startLoop = () => {
      if (!raf && visible && !document.hidden) {
        prev = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }
    const stopLoop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) startLoop()
      else stopLoop()
    })
    io.observe(canvas)
    const onVis = () => (document.hidden ? stopLoop() : startLoop())
    document.addEventListener('visibilitychange', onVis)
    const ro = new ResizeObserver(size)
    ro.observe(canvas)
    // the theme can change the lines' colour
    const mo = new MutationObserver(() => {
      color = getComputedStyle(canvas).color || color
      ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || ink
      chrome = getComputedStyle(document.documentElement).getPropertyValue('--chrome-1').trim() || chrome
      canvasBg = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || canvasBg
      dirty = true
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    startLoop()
    return () => {
      stopLoop()
      io.disconnect()
      ro.disconnect()
      mo.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [rings, cx, cy, step, frame, anchor, Array.isArray(centerOn) ? centerOn.join('|') : centerOn, parallax, drive, avoid?.join('|'), reveal])

  if (!reveal) return <canvas ref={canvasRef} className={className} aria-hidden />
  return (
    <>
      <canvas ref={canvasRef} className={className} aria-hidden />
      <canvas
        ref={revealRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ mixBlendMode: 'color-dodge', filter: 'brightness(2.6) saturate(0)' }}
      />
    </>
  )
}
