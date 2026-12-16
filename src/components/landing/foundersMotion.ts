// The founders' faces in motion, in one place for the home page and its test page (/lab/founders), so what is tuned on the test page
// is what the home page shows.
//   arrive: the lines leave the measured lot's rings and draw the first face on (driven by the scroll as the section comes up)
//   faces:  the first face, the chrome sheen running over its features, the change to the next face, and the last face undrawn
import type { gsap } from '../../lib/motion'
import type { Portrait } from '../brand/LiveContours'
import { FOUNDER_PEN } from './founderPen'

/** the size of the lot's rings (as the field's aScale; with aRings 6: the six inner rings, well inside the lot) */
export const LOT_RINGS = 0.15
/** each founder's share of the pinned section (timeline units) */
export const GAP = 1.35

/** the field the page drives (LiveContours' drive): only what this motion sets */
type Field = { x: number; y: number; swell: number; portrait?: Portrait } & Record<string, unknown>

/** where the chrome sheen runs on each face, so the light picks out the features the way a monogram's would: over each portrait's
 *  800 x 1000, read from the portraits themselves (both are matched on the head: same eye line and centre). Each line runs the way the highlight slides; order: the brow first, then the nose, the cheekbones, the lips, the jaw */
export const FACE_GUIDES: NonNullable<Portrait['guides']> = [
  // Ronald
  [
    { pts: [255, 335, 292, 318, 332, 312, 375, 320, 412, 332, 452, 320, 495, 312, 540, 315, 585, 335], order: 0, width: 26 },
    { pts: [416, 352, 419, 395, 424, 435, 432, 470], order: 1, width: 24 },
    { pts: [386, 482, 410, 492, 432, 494, 456, 492, 478, 482], order: 1, width: 16 },
    { pts: [258, 408, 298, 424, 345, 445], order: 2, width: 34 },
    { pts: [570, 410, 532, 426, 490, 446], order: 2, width: 34 },
    { pts: [345, 527, 388, 516, 430, 521, 474, 515, 520, 526], order: 3, width: 18 },
    { pts: [222, 500, 240, 585, 296, 652, 362, 694, 430, 708, 500, 690, 556, 640, 590, 562, 602, 500], order: 4, width: 28 },
  ],
  // Carlos
  [
    { pts: [288, 346, 334, 330, 380, 342, 418, 352, 462, 342, 510, 330, 556, 338], order: 0, width: 26 },
    { pts: [420, 372, 424, 418, 430, 458, 434, 476], order: 1, width: 24 },
    { pts: [390, 484, 412, 494, 434, 497, 456, 494, 478, 484], order: 1, width: 16 },
    { pts: [272, 430, 314, 445, 352, 456], order: 2, width: 34 },
    { pts: [578, 428, 542, 444, 502, 456], order: 2, width: 34 },
    { pts: [342, 520, 388, 531, 430, 536, 472, 531, 514, 518], order: 3, width: 18 },
    { pts: [248, 515, 268, 598, 318, 660, 378, 695, 430, 703, 490, 686, 540, 640, 570, 570, 580, 508], order: 4, width: 28 },
  ],
]

/** the portrait the field draws, as the page starts it (style: how the lines arrive and leave; the home page keeps its earlier reveal
 *  until the pen drawing is approved on the test page) */
export const newPortrait = (style: Portrait['style'] = 'crown'): Portrait => ({
  maps: [],
  box: '[data-founder-faces]',
  face: 0,
  rise: 0,
  weight: 0,
  light: { y: 0, on: 0 },
  undraw: 0,
  arrive: 1,
  // no chrome sheen: with no guides the engine draws none
  guides: undefined,
  style,
  // each founder drawn by a pen as a single-line portrait, then filled in by the face's own lines
  pen: { paths: FOUNDER_PEN, face: 0, lead: 1, draw: 1, erase: 0 },
  fill: 1,
})

/** the arrival, at p (0 to 1): the lot's rings unwind into strands that run down and draw the first face on; at 1 the field is the ordinary
 *  rings round the face (leg 1: between the face and the next section) */
export function arriveAt(p: number, P: Portrait, field: Field) {
  // (the strands, the lot's rings and the face's arches are all drawn by the portrait: arrive runs them)
  Object.assign(P, { rise: 1, weight: 1, undraw: 0, arrive: p < 0.999 ? p : 1, lotScale: LOT_RINGS })
  // the pen drawing: the lot's rings unwind into one line that runs down to the first founder's left shoulder; from there the
  // pen draws him (his outline over the head, the hairline, the jaw, brows, eyes, nose and mouth), and then his face's own lines fill in
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  if (P.pen) Object.assign(P.pen, { face: 0, lead: p < 0.999 ? clamp(p / 0.32) : 1, draw: p < 0.999 ? clamp((p - 0.18) / 0.62) : 1, erase: 0 })
  P.fill = p < 0.999 ? clamp((p - 0.7) / 0.3) : 1
  if (p < 0.999) Object.assign(field, { leg: 0, bScale: 1, bend: 0, s: 0, aScale: LOT_RINGS, aRings: 6, aHide: true, pencil: 0, tint: [226, 186, 124], tidy: true, glint: 2, stagger: 0.095, spread: 0.3 })
  else Object.assign(field, { leg: 1, aScale: 1, bScale: 1, bend: 0, s: 0, pencil: 0, tint: undefined, aRings: undefined, aHide: false, tidy: false, glint: 1, stagger: 0.07, spread: 1 })
}

/** leaving, at p (0 to 1), style 'calm': the face's lines, run down, carry on into the rings round the next section's place
 *  (the field's next root): the rings' middle moves there (mix) and the arches open into its rings (rise) as the lines land. At 1 they
 *  are that place's rings, drawn by the same lines; the field's own rings never take over in between */
export function leaveAt(p: number, P: Portrait, field: Field) {
  const ease = (v: number) => v * v * (3 - 2 * Math.min(1, Math.max(0, v)))
  const q = Math.min(1, Math.max(0, p))
  // (rise stays just above nothing, so the portrait keeps drawing the rings; below 0.16 the in-between lines thin out to the field's own)
  const go = Math.min(1, q / 0.75)
  Object.assign(P, { land: q, rise: Math.max(0.002, 1 - ease(go)) })
  Object.assign(field, { leg: 1, mix: ease(go), pencil: 0, aScale: 1, bScale: 1, bend: 0, s: 0, tint: undefined, aRings: undefined, aHide: false, tidy: false, glint: 1, stagger: 0.07 })
}

/** the faces on the pinned section's timeline (count founders, GAP each): the field's drift, the sheen, each change of founder (with the
 *  field's swell) and, at count * GAP, the last face undrawn. The page adds its own words and tabs on the same timeline */
export function addFaces(ft: gsap.core.Timeline, P: Portrait, field: Field, count: number) {
  const L = P.light as NonNullable<Portrait['light']>
  ft.fromTo(field, { x: 36, y: 22 }, { x: -36, y: -22, ease: 'none', duration: 2.2 }, 0)
  // (the face is drawn on by the strands arriving from the map, before this timeline starts; here it is held)
  ft.set(P, { rise: 1, weight: 1, undraw: 0, arrive: 1, fill: 1 }, 0.02)
  const pen = P.pen
  if (pen) ft.set(pen, { face: 0, lead: 1, draw: 1, erase: 0 }, 0.02)
  // the sheen: it runs all through the section on its own clock; the scroll moves it on as well (y), and it goes before the
  // face is undrawn
  const end = count * GAP
  ft.fromTo(L, { y: 0 }, { y: 2.6, duration: end - 0.05, ease: 'none', immediateRender: false }, 0.05)
    .fromTo(L, { on: 0 }, { on: 1, duration: 0.18, ease: 'sine.out', immediateRender: false }, 0.05)
    .to(L, { on: 0, duration: 0.16, ease: 'sine.in' }, end - 0.16)
  for (let i = 1; i < count; i++) {
    const at = i * GAP
    // the change of founder: the lines thin, turn into the next face and fill out again, while the field swells outward and settles
    // (face only, 'calm': the lines stay lit and slide, slowly, from one face's form into the next, as if molded)
    if (P.style === 'calm') {
      // (the lines never dim; the next face is sculpted out of them over a longer stretch)
      ft.fromTo(P, { face: i - 1 }, { face: i, duration: 0.95, ease: 'sine.inOut', immediateRender: false }, at - 0.5)
    } else {
      ft.to(P, { weight: 0.12, duration: 0.24, ease: 'sine.in' }, at - 0.42)
        .fromTo(P, { face: i - 1 }, { face: i, duration: 0.3, ease: 'sine.inOut', immediateRender: false }, at - 0.28)
        .to(P, { weight: 1, duration: 0.34, ease: 'sine.out' }, at - 0.08)
    }
    ft.to(field, { swell: 0.2, duration: 0.26, ease: 'sine.out' }, at - 0.3)
      .to(field, { swell: 0, duration: 0.5, ease: 'sine.inOut' }, at - 0.04)
    // the pen: it takes back the founder's drawing from where it began, then draws the next founder
    if (pen) {
      ft.fromTo(pen, { erase: 0 }, { erase: 1, duration: 0.3, ease: 'sine.in', immediateRender: false }, at - 0.44)
        .set(pen, { face: i, erase: 0, draw: 0 }, at - 0.14)
        .fromTo(pen, { draw: 0 }, { draw: 1, duration: 0.55, ease: 'sine.inOut', immediateRender: false }, at - 0.13)
    }
  }
  // leaving: the last founder's face is undrawn, then the field's own
  // rings open back out and carry on down to the next section
  // (the pen drawing: the pen takes the last founder's drawing back and his face's lines fade)
  if (pen) ft.fromTo(pen, { erase: 0 }, { erase: 1, duration: 0.6, ease: 'sine.inOut', immediateRender: false }, end)
  ft.fromTo(P, { fill: 1 }, { fill: 0, duration: 0.5, ease: 'sine.in', immediateRender: false }, end + 0.1)
  if (P.style === 'calm') {
    // (face only: the face's lines fade and the flowy lines run down into the next section, over the whole of the leaving;
    // the field takes over once they have gone)
    // (the exit is synced with the next section's animation: the lines stay, run down, and the page's leaving leg (leaveAt) carries
    // them on into the next section's rings)
    ft.to(P, { undraw: 1, duration: 0.8, ease: 'none' }, end)
    return
  }
  ft.to(P, { undraw: 1, duration: 0.6, ease: 'none' }, end)
    .to(P, { rise: 0, duration: 0.36, ease: 'sine.inOut' }, end + 0.48)
    .to(P, { weight: 0, duration: 0.12, ease: 'sine.in' }, end + 0.72)
}
