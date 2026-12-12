import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackLink, TopBar } from '../components/ui'
import { getRace, myId, myRaces, online, ready, topDaily, classify, type DailyEntry, type RaceDriver, type RaceRecord } from '../lib/firebase'
import { LEVELS, QUESTIONS_PER_LAP, formatLap, isLevel, readDaily, todayKey } from '../lib/quiz'
import { lapLog, type LoggedLap } from '../lib/scores'
import { QUOTES } from '../lib/quotes'
import { roomModeTitle } from './Grid'

const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
const dayKey = (t: number) => new Date(t).toLocaleDateString('en-CA')
const short = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** Leaderboard: your own laps day by day, and the rooms you raced in. */
export default function Leaderboard() {
  const [tab, setTab] = useState<'you' | 'rooms'>('you')
  useEffect(() => {
    document.title = 'Leaderboard | Apex Atlas'
  }, [])
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-5xl p-4 sm:p-8">
        <BackLink />
        <h1 className="display mt-2 text-5xl sm:text-6xl">Leaderboard</h1>
        <QuoteCard />
        <div role="tablist" aria-label="Leaderboard" className="mt-8 grid grid-cols-2 border-[3px] border-ink">
          {(
            [
              ['you', 'You'],
              ['rooms', 'Your rooms'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              onClick={() => setTab(id)}
              className={`min-h-12 px-4 text-lg font-bold ${tab === id ? 'bg-ink text-cream' : 'text-ink hover:bg-sun/40'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
          {tab === 'you' ? <YouPanel /> : <RoomsPanel />}
        </div>
      </main>
    </>
  )
}

/* ---------- a word from the drivers ---------- */

function QuoteCard() {
  // today's quote first, then a new one every 9 seconds; tap for the next
  const [i, setI] = useState(() => Math.floor(Date.now() / 86400000) % QUOTES.length)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((n) => (n + 1) % QUOTES.length), 9000)
    return () => clearInterval(t)
  }, [i])
  const q = QUOTES[i]
  return (
    <figure className="poster poster-sky mt-6 overflow-hidden text-cream">
      <div className="chequer h-3" aria-hidden />
      <button
        type="button"
        onClick={() => setI((n) => (n + 1) % QUOTES.length)}
        className="block w-full px-5 py-5 text-left sm:px-8 sm:py-7"
        aria-label="Next quote"
      >
        <blockquote key={i} className="display text-2xl leading-tight sm:text-4xl" aria-live="polite">
          {'\u201c'}{q.text}{'\u201d'}
        </blockquote>
        <figcaption className="mt-3 text-base">
          <span className="font-bold">{q.who}</span>
          <span className="text-cream/80">, {q.when}</span>
        </figcaption>
      </button>
    </figure>
  )
}

/* ---------- you ---------- */

type Day = { key: string; at: number; laps: number; correct: number }

function allDays(log: LoggedLap[]): Day[] {
  const now = new Date()
  const first = log.reduce((m, l) => Math.min(m, l.at), now.getTime())
  const start = new Date(first)
  const days: Day[] = []
  // every day from the first lap ever raced to today (at least a week, so the graph never looks empty)
  for (let d = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12); ; d.setDate(d.getDate() + 1)) {
    days.push({ key: dayKey(d.getTime()), at: d.getTime(), laps: 0, correct: 0 })
    if (dayKey(d.getTime()) === dayKey(now.getTime())) break
  }
  while (days.length < 7) {
    const at = new Date(days[0].at)
    at.setDate(at.getDate() - 1)
    days.unshift({ key: dayKey(at.getTime()), at: at.getTime(), laps: 0, correct: 0 })
  }
  const byKey = new Map(days.map((d) => [d.key, d]))
  for (const l of log) {
    const d = byKey.get(dayKey(l.at))
    if (d) {
      d.laps++
      d.correct += l.correct
    }
  }
  return days
}

function streak(log: LoggedLap[]) {
  const played = new Set(log.map((l) => dayKey(l.at)))
  const d = new Date()
  if (!played.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1) // today not raced yet: count up to yesterday
  let n = 0
  while (played.has(dayKey(d.getTime()))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

function YouPanel() {
  const log = useMemo(lapLog, [])
  const days = useMemo(() => allDays(log), [log])
  const today = days[days.length - 1]
  const dailies = useMemo(() => {
    const out: { key: string; lapMs: number; correct: number }[] = []
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i) ?? ''
        if (!/^apex:daily:\d{4}-\d{2}-\d{2}$/.test(key)) continue
        const r = readDaily(key.slice(11))
        if (r) out.push({ key: key.slice(11), lapMs: r.lapMs, correct: r.correct })
      }
    } catch {
      /* storage blocked */
    }
    return out.sort((a, b) => b.key.localeCompare(a.key))
  }, [])
  const bestDaily = dailies.reduce<number | null>((b, d) => (b === null || d.lapMs < b ? d.lapMs : b), null)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Laps today" value={String(today.laps)} />
        <Stat label="Correct today" value={String(today.correct)} />
        <Stat label="Day streak" value={String(streak(log))} />
        <Stat label="Best Daily GP" value={bestDaily === null ? '-' : formatLap(bestDaily)} />
      </dl>

      <section aria-labelledby="graph" className="sheet p-4 sm:p-6">
        <h2 id="graph" className="display text-3xl">Your score, day by day</h2>
        <ScoreGraph days={days} />
      </section>

      <section aria-labelledby="daily-history" className="sheet p-4 sm:p-6">
        <h2 id="daily-history" className="display text-3xl">Your Daily Grand Prix</h2>
        {dailies.length === 0 ? (
          <p className="mt-2 text-dust">
            No Daily Grand Prix laps yet.{' '}
            <Link to="/play/daily" className="font-bold text-ink underline underline-offset-4 hover:text-poster">Race today's lap</Link>
          </p>
        ) : (
          <ol className="mt-3 border-t-[3px] border-ink">
            {dailies.map((d) => (
              <li key={d.key} className="flex items-center gap-4 border-b border-line/60 py-2 last:border-b-0">
                <span className="flex-1">{short(new Date(`${d.key}T12:00:00`).getTime())}</span>
                <span className="text-sm text-dust">{d.correct}/{QUESTIONS_PER_LAP}</span>
                <span className="timing text-xl">{formatLap(d.lapMs)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {online && <TodayDaily />}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="sheet px-4 py-3">
      <dt className="text-sm text-dust">{label}</dt>
      <dd className="timing text-3xl">{value}</dd>
    </div>
  )
}

/** Bar chart: one bar per day since your first lap, the number above it, the date below.
    Days without laps show a flat mark. It scrolls sideways and opens at today. Tap a bar to read that day. */
function ScoreGraph({ days }: { days: Day[] }) {
  const [pick, setPick] = useState(days.length - 1)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])
  const max = Math.max(10, ...days.map((d) => d.correct))
  const sel = days[pick]
  return (
    <div className="mt-4">
      <div ref={scroller} className="overflow-x-auto pb-2">
        <div className="ml-auto flex w-max min-w-full flex-col">
          <div className="flex h-56 items-end gap-1.5 border-b-2 border-ink" role="group" aria-label="Correct answers per day">
            {days.map((d, i) => {
              const on = i === pick
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setPick(i)}
                  aria-pressed={on}
                  aria-label={`${short(d.at)}: ${d.correct} correct from ${d.laps} ${d.laps === 1 ? 'lap' : 'laps'}`}
                  className="flex h-full w-7 shrink-0 flex-col items-center justify-end sm:w-9"
                >
                  {d.correct > 0 && <span className="mb-1 text-xs font-bold sm:text-sm">{d.correct}</span>}
                  <span
                    className={`block w-full ${d.correct > 0 ? (on ? 'bg-poster' : 'bg-sun') : on ? 'bg-ink' : 'bg-line'}`}
                    style={{ height: d.correct > 0 ? `calc((100% - 1.5rem) * ${d.correct / max})` : 3 }}
                  />
                </button>
              )
            })}
          </div>
          <div className="mt-1 flex gap-1.5" aria-hidden>
            {days.map((d, i) => {
              const date = new Date(d.at)
              const first = i === 0 || date.getDate() === 1
              return (
                <span key={d.key} className={`w-7 shrink-0 text-center text-xs leading-tight sm:w-9 sm:text-sm ${i === pick ? 'font-bold text-ink' : 'text-dust'}`}>
                  {date.getDate()}
                  {first && <span className="block">{date.toLocaleDateString(undefined, { month: 'short' })}</span>}
                </span>
              )
            })}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center" aria-live="polite">
        <span className="font-bold">{pick === days.length - 1 ? 'Today' : short(sel.at)}</span>: {sel.correct} correct from {sel.laps} {sel.laps === 1 ? 'lap' : 'laps'}.
      </p>
    </div>
  )
}

function TodayDaily() {
  const [rows, setRows] = useState<(DailyEntry & { id: string })[] | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    ready()
      .then(() => topDaily(todayKey()))
      .then((r) => live && setRows(r))
      .catch(() => live && setRows(null))
    return () => {
      live = false
    }
  }, [])
  if (rows === null) return null
  return (
    <section aria-labelledby="today-daily" className="sheet p-4 sm:p-6">
      <h2 id="today-daily" className="display text-3xl">Today's Daily Grand Prix</h2>
      <p className="text-dust">Everyone's fastest laps today.</p>
      {rows === undefined ? (
        <p className="mt-3 text-dust">Fetching the timing sheet...</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-dust">
          Nobody has raced today yet.{' '}
          <Link to="/play/daily" className="font-bold text-ink underline underline-offset-4 hover:text-poster">Be the first</Link>
        </p>
      ) : (
        <ol className="mt-3 border-t-[3px] border-ink">
          {rows.map((r, i) => (
            <li key={r.id} className={`flex items-center gap-4 border-b border-line/60 py-2 last:border-b-0 ${r.id === myId ? 'bg-sun/40' : ''}`}>
              <span className="timing w-10 text-2xl">P{i + 1}</span>
              <span className="flex-1 truncate font-semibold">
                {r.name}
                {r.id === myId && ' (you)'}
              </span>
              <span className="text-sm text-dust">{r.correct}/{QUESTIONS_PER_LAP}</span>
              <span className="timing text-xl">{formatLap(r.lapMs)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/* ---------- your rooms ---------- */

type Standing = { id: string; name: string; color: string; races: number; wins: number; points: number }

function RoomsPanel() {
  const [races, setRaces] = useState<{ id: string; race: RaceRecord }[] | null | undefined>(undefined)
  useEffect(() => {
    if (!online) return
    let live = true
    Promise.all(myRaces().map((id) => getRace(id).then((race) => (race ? { id, race } : null)).catch(() => null)))
      .then((r) => live && setRaces(r.filter((x): x is { id: string; race: RaceRecord } => x !== null).sort((a, b) => (b.race.at ?? 0) - (a.race.at ?? 0))))
      .catch(() => live && setRaces(null))
    return () => {
      live = false
    }
  }, [])

  // a championship per room: F1 points for each race, 25 for a win down to 1 for 10th
  const rooms = useMemo(() => {
    const out = new Map<string, Map<string, Standing>>()
    for (const { race } of races ?? []) {
      const table = out.get(race.code) ?? new Map<string, Standing>()
      out.set(race.code, table)
      classify<RaceDriver>(Object.entries(race.drivers ?? {})).forEach(([id, d], i) => {
        const s = table.get(id) ?? { id, name: d.name, color: d.color, races: 0, wins: 0, points: 0 }
        s.races++
        if (d.done) {
          s.points += POINTS[i] ?? 0
          if (i === 0) s.wins++
        }
        table.set(id, s)
      })
    }
    return [...out.entries()].map(([code, t]) => ({ code, rows: [...t.values()].sort((a, b) => b.points - a.points || b.wins - a.wins) }))
  }, [races])

  if (!online) return <p className="text-dust">Room scores need the race server.</p>
  if (races === undefined) return <p className="text-dust">Fetching your rooms...</p>
  if (races === null) return <p className="text-dust">Couldn't reach the race server. Check your connection and try again.</p>
  if (races.length === 0)
    return (
      <p className="text-dust">
        You haven't raced in a room yet.{' '}
        <Link to="/grid" className="font-bold text-ink underline underline-offset-4 hover:text-poster">Race friends</Link>
      </p>
    )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      {rooms.map(({ code, rows }) => (
        <section key={code} aria-labelledby={`room-${code}`} className="sheet p-4 sm:p-6">
          <h2 id={`room-${code}`} className="display text-3xl">Room {code}</h2>
          <p className="text-dust">Points from your races here: 25 for a win, 18 for second, down to 1 for tenth.</p>
          <ol className="mt-3 border-t-[3px] border-ink">
            {rows.map((s, i) => (
              <li key={s.id} className={`flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0 ${s.id === myId ? 'bg-sun/40' : ''}`}>
                <span className="timing w-10 text-2xl">P{i + 1}</span>
                <span className="size-3 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="flex-1 truncate font-semibold">
                  {s.name}
                  {s.id === myId && ' (you)'}
                </span>
                <span className="text-sm text-dust">
                  {s.wins} {s.wins === 1 ? 'win' : 'wins'}, {s.races} {s.races === 1 ? 'race' : 'races'}
                </span>
                <span className="timing w-14 text-right text-xl">{s.points}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section aria-labelledby="room-races" className="sheet p-4 sm:p-6">
        <h2 id="room-races" className="display text-3xl">Your room races</h2>
        <ul className="mt-3 border-t-[3px] border-ink">
          {races.map(({ id, race }) => {
            const rows = classify<RaceDriver>(Object.entries(race.drivers ?? {}))
            const mine = rows.findIndex(([did]) => did === myId)
            const me = mine >= 0 ? rows[mine][1] : null
            const level = isLevel(race.level) ? race.level : 'medium'
            return (
              <li key={id} className="border-b border-line/60 last:border-b-0">
                <Link to={`/race/${id}`} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 py-2 hover:bg-sun/40">
                  <span className="font-bold">
                    {roomModeTitle(race.mode)} | {LEVELS[level].title}
                  </span>
                  <span className="text-sm text-dust">
                    Room {race.code}
                    {race.at ? `, ${short(race.at)}` : ''}
                  </span>
                  <span className="ml-auto">
                    {me ? (me.dnf ? 'DNF' : <>P{mine + 1} of {rows.length}</>) : `${rows.length} drivers`}
                    {me?.done && <span className="timing ml-3">{formatLap(me.lapMs)}</span>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}