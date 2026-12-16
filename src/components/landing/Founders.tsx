import { useState } from 'react'
import { IoLogoLinkedin } from 'react-icons/io5'
import type { Founder } from './foundersData'

// One founder's chapter: a full-screen aerial of the Valley, the name, a short general story, LinkedIn, and the
// portrait standing at the right with its edges fading into the scene (data-founder-portrait; the page animates it).

/** where the founders' faces are: the field's own rings draw them here (LiveContours, drive.portrait), so this is
 *  only their place, with the portraits named for screen readers */
export function FounderFaces({ list }: { list: Founder[] }) {
  return (
    <figure data-founder-faces className="founder-portrait absolute bottom-[6vh] left-[71%] h-[min(80vh,1000px)] -translate-x-1/2">
      <figcaption className="sr-only">{list.map((f) => `Portrait of ${f.name}`).join('; ')}</figcaption>
    </figure>
  )
}

export function FounderChapter({
  f,
  stacked = false,
  portrait = true,
  aerial = true,
}: {
  f: Founder
  stacked?: boolean
  portrait?: boolean
  aerial?: boolean
}) {
  const [hasPortrait, setHasPortrait] = useState(portrait)
  return (
    <article
      id={`founder-${f.key}${stacked ? '-stacked' : ''}`}
      data-founder
      className={`${stacked ? 'relative pt-48 md:pt-72' : 'absolute inset-0'} flex items-end overflow-hidden`}
      aria-label={f.name}
    >
      {/* the Valley aerial behind the chapter; off on the landing page, where a live contour field sits behind both founders instead */}
      {aerial && (
        <>
          <img
            data-founder-img
            src={f.image}
            alt={f.alt}
            className="absolute inset-0 h-full w-full scale-[1.08] object-cover"
            loading="lazy"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/75 to-canvas/10" />
          <div className="absolute inset-0 bg-gradient-to-r from-canvas/85 via-canvas/25 to-transparent" />
          {/* the bottom of the aerial dissolves fully into the page, so the next section continues it without an edge */}
          <div className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-canvas from-15% to-transparent" />
        </>
      )}
      {hasPortrait && (
        // the portrait on its own (the one-by-one layout; the pinned layout shares one place for both faces, see FounderFaces)
        // stacked (shorter on phones): the chapter is as tall as its content, with the portrait in the room above the name
        <figure className="founder-face absolute right-6 top-4 w-32 md:top-8 md:w-44">
          <img
            src={f.portrait}
            alt={`Portrait of ${f.name}`}
            onError={() => setHasPortrait(false)}
            className="h-full w-full object-cover object-top"
            loading="lazy"
            decoding="async"
          />
        </figure>
      )}
      <div className="relative mx-auto w-full max-w-7xl px-6 pb-16 md:px-12 md:pb-20">
        <div data-founder-copy className="@container max-w-2xl">
          <p className="text-[15px] text-ink-2">{f.role}</p>
          <h3 className="font-display mt-2 text-[clamp(3.2rem,15cqi,8rem)] leading-[0.92] font-light">{f.name}</h3>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-ink-2">{f.story}</p>
          <a
            href={f.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2.5 rounded-full border border-line-strong bg-canvas/40 px-5 py-3 text-[15px] text-ink backdrop-blur transition-[border-color] hover:border-ink-3"
          >
            <IoLogoLinkedin size={18} />
            {f.name} on LinkedIn
          </a>
        </div>
      </div>
    </article>
  )
}
