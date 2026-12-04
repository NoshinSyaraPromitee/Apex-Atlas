import { formatLap, QUESTIONS_PER_LAP } from '../lib/quiz'
import type { BestLap } from '../lib/scores'

/** "Your best laps": this device's ten fastest laps for the same race type and level. */
export default function PersonalBoard({ laps, thisLap, label }: { laps: BestLap[]; thisLap: number; label: string }) {
  const rank = laps.findIndex((l) => l.at === thisLap)
  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return (
    <section aria-labelledby="best-laps" className="sheet mt-8 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id="best-laps" className="display text-3xl">Your best laps</h3>
        <span className="text-sm text-dust">{label}</span>
      </div>
      <p className="mt-1 font-bold">
        {rank === 0 && laps.length > 1
          ? 'New personal best.'
          : rank === 0
            ? 'Your first lap on this board. Race again to beat it.'
            : rank > 0
              ? `This lap is P${rank + 1} on your board.`
              : `This lap didn't make your top ${laps.length}.`}
      </p>
      <ol className="mt-3 border-t-[3px] border-ink">
        {laps.map((l, i) => (
          <li key={l.at} className={`flex items-center gap-4 border-b border-line/60 py-2 last:border-b-0 ${l.at === thisLap ? 'bg-sun/40' : ''}`}>
            <span className="timing w-10 text-2xl">P{i + 1}</span>
            <span className="flex-1 text-sm text-dust">
              {day(l.at)}
              {l.at === thisLap && <span className="ml-2 font-bold text-ink">This lap</span>}
            </span>
            <span className="text-sm text-dust">
              {l.correct}/{QUESTIONS_PER_LAP}
            </span>
            <span className="timing text-xl">{formatLap(l.lapMs)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-dust">Saved on this device only.</p>
    </section>
  )
}