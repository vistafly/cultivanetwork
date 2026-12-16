// GSAP set up once for the whole site. Pages import from here, not from 'gsap' directly, so the plugins are
// registered before use. Everything animated checks reducedMotion() first (or uses gsap.matchMedia).
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(useGSAP, ScrollTrigger, DrawSVGPlugin, MorphSVGPlugin)

gsap.defaults({ ease: 'power3.out', duration: 0.8 })

// a phone's address bar slides in and out while scrolling and changes the window height; re-measuring every pinned scene each time
// made the page jump. Real resizes (rotating, a resized window) still re-measure.
ScrollTrigger.config({ ignoreMobileResize: true })

export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** media queries for gsap.matchMedia(): full motion vs. reduced */
export const MOTION = {
  full: '(prefers-reduced-motion: no-preference)',
  reduced: '(prefers-reduced-motion: reduce)',
  desktop: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
  mobile: '(max-width: 1023px) and (prefers-reduced-motion: no-preference)',
} as const

export { gsap, ScrollTrigger, useGSAP }
