import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CircuitTrace from '../components/CircuitTrace'
import CarWashLoader from '../components/CarWashLoader'
import { carSetTitle } from '../components/CarSetPicker'
import { ErrorFlag, TopBar, useCircuits } from '../components/ui'
import { classify, myId, online, watchRace, type RaceDriver, type RaceRecord } from '../lib/firebase'
import { LEVELS, QUESTIONS_PER_LAP, formatLap, isLevel, pickCircuitIndex } from '../lib/quiz'
import { roomModeTitle } from './Grid'

/** A saved room race: the final classification, still here after everyone left the room. */
export default function RaceResult() {
  const id = useParams().id ?? ''
  const { circuits } = useCircuits()
  const [race, setRace] = useState<RaceRecord | null | undefined>(undefined)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!online) return
    return watchRace(id, setRace, setErr)
  }, [id])

  if (!online) return <><TopBar /><ErrorFlag message="Race results need the race server. Add your Firebase keys to .env and restart the dev server." /></>
  if (err) return <><TopBar /><ErrorFlag message={err} /></>
  if (race === undefined) return <><TopBar /><CarWashLoader label="Fetching the timing sheet" /></>
  if (race === null)
    return (
      <>
        <TopBar />
        <ErrorFlag
          message="This race result doesn't exist."
          action={<Link className="font-bold underline underline-offset-4 hover:text-poster" to="/grid">Back to Race friends</Link>}
        />
      </>
    )

  const level = isLevel(race.level) ? race.level : 'medium'
  const title = race.mode === 'cars' ? `${roomModeTitle(race.mode)} (${carSetTitle(race.carSet ?? 'mix')})` : roomModeTitle(race.mode)
  const circuit = circuits ? circuits[pickCircuitIndex(race.seed, circuits.length)] : null
  const rows = classify<RaceDriver>(Object.entries(race.drivers ?? {}))
  const when = race.at ? new Date(race.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

  return (
    <>
      <TopBar title={`Room ${race.code}`} />
      <main className="mx-auto grid max-w-5xl gap-8 p-4 sm:p-8 lg:grid-cols-2">
        <div>
          <Link to="/grid" className="inline-flex min-h-10 items-center gap-2 text-dust underline-offset-4 hover:text-chalk hover:underline">
            <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
            Back to Race friends
          </Link>
          <div className="chequer mt-3 h-3" aria-hidden />
          <h1 className="display mt-4 text-5xl">Final classification</h1>
          <p className="text-dust">
            {title} on {LEVELS[level].title}, room {race.code}
            {when && `, ${when}`}.
          </p>
          <ol className="sheet mt-4 border-t-[3px] border-ink px-3">
            {rows.map(([did, p], i) => (
              <li key={did} className={`flex items-center gap-3 border-b border-line/60 py-3 ${did === myId ? 'bg-sun/40' : ''}`}>
                <span className="timing w-10 text-3xl">P{i + 1}</span>
                <span className="size-3 rounded-full" style={{ background: p.color }} />
                <span className="flex-1 truncate font-semibold">
                  {p.name}
                  {did === myId && ' (you)'}
                </span>
                <span className="text-sm text-dust">
                  {p.correct}/{QUESTIONS_PER_LAP}
                </span>
                <span className="timing w-28 text-right text-xl">{p.done ? formatLap(p.lapMs) : p.dnf ? 'DNF' : `S${p.answered + 1}`}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-dust">DNF: left the room before the chequered flag.</p>
        </div>
        {circuit && (
          <div>
            <CircuitTrace circuit={circuit} sectors={QUESTIONS_PER_LAP} className="mx-auto w-full max-w-[420px]" />
            <p className="text-center text-dust">{circuit.name}</p>
          </div>
        )}
      </main>
    </>
  )
}