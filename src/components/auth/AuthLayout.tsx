import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { gsap, MOTION, useGSAP } from '../../lib/motion'
import Contours from '../brand/Contours'
import Monogram from '../brand/Monogram'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: React.ReactNode
  footer: React.ReactNode
}

/** Sign in / sign up: the monogram on its ground at the left (wide screens), the form at the right. */
export default function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION.full, () => {
        gsap.from('[data-monogram]', { drawSVG: '0%', duration: 2.2, ease: 'power2.inOut' })
        gsap.from('[data-contour]', { opacity: 0, duration: 1.6, stagger: 0.05, ease: 'power1.out' })
        gsap.from('[data-auth-form] > *', { y: 14, opacity: 0, duration: 0.7, stagger: 0.06, delay: 0.2 })
      })
      return () => mm.revert()
    },
    { scope: root }
  )

  return (
    <div ref={root} className="grain grid min-h-screen bg-canvas lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line lg:block">
        <Contours className="absolute inset-0 h-full w-full text-ink-4" cx={600} cy={470} />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Link to="/" className="flex w-fit items-center gap-3 text-ink-2 transition hover:text-ink">
            <Monogram className="h-8 w-auto" weight={26} />
            <span className="text-sm font-medium">Cultiva Network</span>
          </Link>
          <Monogram className="mx-auto h-[46vh] max-h-[420px] w-auto" />
          <p className="font-display max-w-sm text-2xl leading-snug font-light text-ink-2">
            The trades, services and businesses of your region, on one network.
          </p>
        </div>
      </aside>

      <main className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm" data-auth-form>
          <Link to="/" className="mb-10 flex w-fit items-center gap-3 lg:hidden" aria-label="Cultiva Network home">
            <Monogram className="h-10 w-auto" weight={24} />
          </Link>
          <h1 className="font-display text-4xl font-light text-ink">{title}</h1>
          <p className="mt-2 mb-8 text-sm text-ink-3">{subtitle}</p>
          {children}
          <div className="mt-8 text-sm text-ink-3">{footer}</div>
        </div>
      </main>
    </div>
  )
}

/** Shared input look for the auth forms */
export const authInput =
  'w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink outline-none transition placeholder:text-ink-4 focus:border-primary'

export const authButton =
  'w-full rounded-xl bg-ink py-3 text-base font-semibold text-canvas transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40'

export function AuthError({ message }: { message: string }) {
  if (!message) return null
  return (
    <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
      {message}
    </div>
  )
}
