import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { IoClose } from 'react-icons/io5'

// Terms of Service and Privacy Policy in a panel over the page, rather than a new page or tab. The documents stay the site's own static pages (public/*.html), shown in a
// same-origin frame; the panel closes with Esc, the close button or a click outside.

export type LegalDoc = 'terms' | 'privacy'
const DOCS: Record<LegalDoc, { title: string; src: string }> = {
  terms: { title: 'Terms of Service', src: '/terms-of-service.html' },
  privacy: { title: 'Privacy Policy', src: '/privacy-policy.html' },
}

const LegalContext = createContext<(doc: LegalDoc) => void>(() => {})

export function useLegal() {
  return useContext(LegalContext)
}

export function LegalProvider({ children }: { children: React.ReactNode }) {
  const [doc, setDoc] = useState<LegalDoc | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  const open = useCallback((d: LegalDoc) => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setDoc(d)
  }, [])
  const close = useCallback(() => {
    setDoc(null)
    returnFocus.current?.focus()
  }, [])

  useEffect(() => {
    if (!doc) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [doc, close])

  return (
    <LegalContext.Provider value={open}>
      {children}
      {doc && (
        <div className="pc-fit fixed inset-0 z-[70] flex justify-end bg-scrim backdrop-blur-sm" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={DOCS[doc].title}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col border-l border-line bg-canvas shadow-soft animate-[legal-in_.35s_var(--ease-field)]"
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div className="flex gap-1 rounded-full bg-surface p-1" role="tablist" aria-label="Documents">
                {(Object.keys(DOCS) as LegalDoc[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="tab"
                    aria-selected={d === doc}
                    onClick={() => setDoc(d)}
                    className={`rounded-full px-4 py-1.5 text-sm transition ${d === doc ? 'bg-surface-3 text-ink' : 'text-ink-3 hover:text-ink'}`}
                  >
                    {DOCS[d].title}
                  </button>
                ))}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink-3 transition hover:bg-surface-2 hover:text-ink"
              >
                <IoClose size={20} />
              </button>
            </div>
            <iframe
              key={doc}
              title={DOCS[doc].title}
              src={DOCS[doc].src}
              className="w-full flex-1 bg-black"
              onLoad={(e) => {
                // inside the panel the page's own "Back to Home" link would load the site in the frame: hide it
                try {
                  const back = e.currentTarget.contentDocument?.querySelector('.back-icon')?.closest('a')
                  if (back) back.style.display = 'none'
                } catch {
                  // not same-origin (never expected): leave the page as it is
                }
              }}
            />
          </div>
        </div>
      )}
    </LegalContext.Provider>
  )
}

/** a link that opens a legal document in the panel (keeps a real href for new-tab / no-JS use) */
export function LegalLink({ doc, className, children }: { doc: LegalDoc; className?: string; children: React.ReactNode }) {
  const open = useLegal()
  return (
    <a
      href={DOCS[doc].src}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        open(doc)
      }}
      className={className}
    >
      {children}
    </a>
  )
}
