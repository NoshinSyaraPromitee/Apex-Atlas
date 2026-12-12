import { useEffect, useRef, useState, type ReactNode } from 'react'
import { imageLoads, loadNews, timeAgo, type NewsItem } from '../lib/news'

/** A news photo printed like an old race programme: sepia-brown inks, darkened edges,
    halftone dots and paper grain, so it sits with the 70s/80s posters. */
export function RetroPhoto({ src, className = '' }: { src: string; className?: string }) {
  return (
    <div className={`relative isolate overflow-hidden bg-[#5a3a22] ${className}`}>
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover"
        style={{ filter: 'sepia(0.8) saturate(0.9) contrast(1.1) brightness(1)' }}
      />
      <div aria-hidden className="absolute inset-0 mix-blend-multiply" style={{ background: 'linear-gradient(180deg, rgba(166,104,52,0.28) 0%, rgba(96,54,24,0.4) 100%)' }} />
      <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(42,29,23,0.5) 100%)' }} />
      <div aria-hidden className="halftone absolute inset-0 opacity-20 mix-blend-multiply" />
      <div aria-hidden className="grain absolute inset-0 opacity-60" />
    </div>
  )
}

/** The Daily Grand Prix poster's picture: today's top racing story, with its headline underneath.
    Tapping either opens the story card. With no news (or no connection) the usual poster photo shows. */
export default function DailyNews({ fallback }: { fallback: ReactNode }) {
  const [news, setNews] = useState<{ top: NewsItem; all: NewsItem[] } | null>(null)
  const [open, setOpen] = useState<NewsItem | null>(null)

  useEffect(() => {
    let alive = true
    loadNews().then(async (items) => {
      // the first story whose photo actually loads; news sites sometimes block their pictures
      for (const n of items.slice(0, 4)) {
        if (!alive) return
        if (await imageLoads(n.image)) {
          if (alive) setNews({ top: n, all: items })
          return
        }
      }
    })
    return () => {
      alive = false
    }
  }, [])

  if (!news) return <>{fallback}</>
  const { top, all } = news
  return (
    <>
      <button type="button" onClick={() => setOpen(top)} className="group relative block w-full text-left" aria-label={`Read: ${top.title}`}>
        <RetroPhoto src={top.image} className="-mt-px h-[240px] transition-[filter] group-hover:brightness-110 sm:h-[380px]" />
      </button>
      <div className="bg-ink px-5 pb-5 pt-4 sm:px-9 sm:pb-28">
        <button type="button" onClick={() => setOpen(top)} className="line-clamp-3 text-left font-display text-xl font-bold leading-snug text-cream hover:text-sun sm:text-2xl">
          {top.title}
        </button>
        <p className="mt-1 text-sm text-cream/70">
          {top.source}
          {top.published && `, ${timeAgo(top.published)}`}. Tap the headline for the story.
        </p>
      </div>
      <StoryCard story={open} others={all.filter((n) => n.id !== open?.id).slice(0, 3)} onPick={setOpen} onClose={() => setOpen(null)} />
    </>
  )
}

function StoryCard({ story, others, onPick, onClose }: { story: NewsItem | null; others: NewsItem[]; onPick: (n: NewsItem) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (story && !d.open) d.showModal()
    if (!story && d.open) d.close()
    d.scrollTop = 0
  }, [story])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={story?.title ?? 'News story'}
      className="m-auto max-h-[90vh] w-[min(640px,92vw)] overflow-y-auto border-[3px] border-ink bg-cream p-0 text-ink shadow-[8px_10px_0_#2A1D17] backdrop:bg-ink/60"
    >
      {story && (
        <article>
          <RetroPhoto src={story.image} className="h-56 sm:h-72" />
          <div className="p-5 sm:p-7">
            <p className="text-sm text-dust">
              {story.source}
              {story.published && `, ${timeAgo(story.published)}`}
            </p>
            <h2 className="display mt-1 text-3xl leading-tight sm:text-4xl">{story.title}</h2>
            {story.description && <p className="mt-3 text-lg leading-relaxed">{story.description}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={story.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center rounded-full bg-poster px-6 font-display text-lg font-bold text-cream no-underline hover:bg-[#b8320f]"
              >
                Read the full story on {story.source}
              </a>
              <button type="button" onClick={onClose} className="inline-flex min-h-12 items-center rounded-full border-2 border-ink px-6 font-display text-lg font-bold hover:bg-ink hover:text-cream">
                Close
              </button>
            </div>
            {others.length > 0 && (
              <>
                <h3 className="display mt-8 text-2xl">More from the paddock</h3>
                <ul className="mt-2 border-t-2 border-ink">
                  {others.map((n) => (
                    <li key={n.id} className="border-b border-line/60">
                      <button type="button" onClick={() => onPick(n)} className="w-full py-3 text-left hover:text-poster">
                        <span className="block font-bold leading-snug">{n.title}</span>
                        <span className="text-sm text-dust">
                          {n.source}
                          {n.published && `, ${timeAgo(n.published)}`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-6 text-sm text-dust">
              Headlines from{' '}
              <a href="https://currentsapi.services/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
                Currents API
              </a>
              .
            </p>
          </div>
        </article>
      )}
    </dialog>
  )
}