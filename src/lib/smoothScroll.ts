// Smooth, eased scrolling on the public page. A wheel or trackpad movement glides to rest instead of jumping in steps, so every scroll-linked animation
// moves smoothly with it. Lenis (pinned in package.json) keeps the page's own native scroll position, so pinned scenes, position: fixed
// layers and ScrollTrigger work as before; it runs on GSAP's ticker so the scroll and the animations move on the same frame.
// Only with a mouse or trackpad (touch screens keep their own native scrolling) and never with reduced motion.
import 'lenis/dist/lenis.css'
import Lenis from 'lenis'
import { gsap, reducedMotion, ScrollTrigger } from './motion'

let lenis: Lenis | null = null

/** start it (once); returns the stop */
export function startSmoothScroll(): () => void {
  if (lenis || typeof window === 'undefined') return () => {}
  if (reducedMotion() || !window.matchMedia?.('(pointer: fine)').matches) return () => {}
  const l = new Lenis({
    lerp: 0.09,
    smoothWheel: true,
    syncTouch: false,
    autoRaf: false,
    // a scrolling box inside the page (a menu, a panel, the comment tool's drawer) scrolls itself, not the page
    allowNestedScroll: true,
    prevent: (node) => !!node.closest?.('[data-lenis-prevent], .pc, .pc-drawer, .pc-card, .pc-qp, dialog, [role=dialog]'),
  })
  lenis = l
  l.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => l.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(tick)
    gsap.ticker.lagSmoothing(500, 33)
    l.destroy()
    if (lenis === l) lenis = null
  }
}

/** move the page to y: through the smooth scroller while it runs (else it would pull the page back to where it was heading) */
export function pageScrollTo(y: number, smooth: boolean) {
  if (lenis) lenis.scrollTo(y, smooth ? { duration: 1.1 } : { immediate: true, force: true })
  else window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' })
}
