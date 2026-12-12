import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { Question } from '../lib/quiz'
import { formatLap, hashSeed } from '../lib/quiz'
import type { LapResult } from './RaceScreen'
import PosterPhoto from './PosterPhoto'
import { Flag } from './ui'

/** The finisher's poster: lap time as the headline, then a printed timing sheet. */
export default function Results({
  result,
  questions,
  actions,
  extra,
  place,
  label,
  top,
}: {
  result: LapResult
  questions: Question[]
  actions: ReactNode
  extra?: ReactNode
  /** circuit location, e.g. "Monza" */
  place?: string
  /** e.g. "Pin the map | Medium" */
  label?: string
  /** shown above everything, top left (the back link) */
  top?: ReactNode
}) {
  const best = Math.min(...result.sectors.filter((s) => s.ok).map((s) => s.ms), Infinity)
  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 p-4 pb-12 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-10">
      {top && <div className="-mb-4 lg:col-span-2">{top}</div>}
      <div>
        <motion.section
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.4 }}
          aria-label="Your lap"
          className="poster poster-sky overflow-hidden text-cream"
        >
          <div className="chequer h-5" aria-hidden />
          <div className="px-5 pb-4 pt-5 sm:px-7">
            {label && <p className="mb-2 inline-block rounded-md bg-cream px-3 py-1 text-sm font-bold text-ink">{label}</p>}
            <p className="text-lg font-bold">Your lap{place ? ` of ${place}` : ''}:</p>
            <p className="timing mt-1 text-[64px] leading-none sm:text-8xl">{formatLap(result.lapMs)}</p>
            <p className="mt-3 text-lg font-bold">
              {result.correct} of {questions.length} sectors clean
              {Number.isFinite(best) && <>. Best sector {(best / 1000).toFixed(3)} s</>}.
            </p>
          </div>
          <PosterPhoto index={hashSeed(String(result.lapMs))} className="h-44 sm:h-56" position="center 60%" alt="" />
        </motion.section>
        <div className="mt-7 flex flex-wrap gap-3">{actions}</div>
      </div>

      <div>
        <section aria-label="Sector review" className="sheet p-4 sm:p-6">
          <h3 className="display text-3xl">Timing sheet</h3>
          <ol className="mt-3 border-t-[3px] border-ink">
            {questions.map((q, i) => {
              const s = result.sectors[i]
              const ok = !!s?.ok
              return (
                <li key={i} className={`flex items-center gap-3 border-b border-line/60 py-2.5 last:border-b-0 ${s && !ok ? 'bg-poster/10' : ''}`}>
                  <span className={`w-8 shrink-0 font-black ${ok ? '' : 'text-marshal'}`}>S{i + 1}</span>
                  <div className="w-10 shrink-0">
                    <Flag cca2={q.country.cca2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {q.kind === 'capital' ? `${q.country.capital}, ${q.country.name}` : q.kind === 'capital-reverse' ? `${q.country.name} (${q.country.capital})` : q.country.name}
                    </p>
                    {s && !ok && (
                      <p className="truncate text-sm text-marshal">
                        Pit stop: you said {s.picked}
                        {s.note ? `, ${s.note}` : ''}
                      </p>
                    )}
                  </div>
                  <span className={`timing text-lg ${ok ? '' : 'text-marshal'}`}>{s ? (s.ms / 1000).toFixed(3) : '-'}</span>
                </li>
              )
            })}
          </ol>
        </section>
        {extra}
      </div>
    </div>
  )
}