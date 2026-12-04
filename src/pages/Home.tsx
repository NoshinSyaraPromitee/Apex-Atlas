import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LightsLoader from '../components/LightsLoader'
import PosterPhoto from '../components/PosterPhoto'
import { ErrorFlag, TopBar, linkButton, useCircuits } from '../components/ui'
import { formatLap, pickCircuitIndex, readDaily, todayKey } from '../lib/quiz'

const IMG = 'https://res.cloudinary.com/dkpfwi4hn/image/upload'
const MODES = [
  { to: '/play/flags', line: 'Name the flag. Territories too.', bg: 'bg-sea', img: `${IMG}/v1796327344/flag_au7d25.png` },
  { to: '/play/capitals', line: 'Countries and capitals, both ways.', bg: 'bg-sun', img: `${IMG}/v1796328015/capital_h7zedy.png` },
  { to: '/play/pin', line: 'Tap the country on the map.', bg: 'bg-olive', img: `${IMG}/v1796327351/map_ar00s6.png` },
  { to: '/explore', line: 'Fly to every Grand Prix circuit.', bg: 'bg-ink', img: `${IMG}/v1796327345/track_n9fnun.png` },
] as const

export default function Home() {
  const nav = useNavigate()
  const { circuits, error } = useCircuits()
  const day = todayKey()
  // days since 1 Jan 1970: goes up by one every day, so the poster photo moves to the next one each day
  const dayNumber = Math.round(Date.parse(day) / 86_400_000)
  const daily = readDaily(day)
  const circuit = circuits ? circuits[pickCircuitIndex(day, circuits.length)] : null
  const dateLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const [code, setCode] = useState('')

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-6 sm:pt-8">
        <div className="flex flex-wrap items-start gap-8 lg:gap-10">
          {/* today's poster */}
          <section aria-label="Daily Grand Prix" className="poster @container relative min-w-0 flex-[1_1_560px] overflow-hidden bg-poster text-cream">
            {error && <ErrorFlag message={error} />}
            {!circuit && !error && <LightsLoader label="Printing today's poster" />}
            {circuit && (
              <>
                <div className="poster-sky px-5 pt-5 sm:px-9 sm:pt-8">
                  <p className="text-lg font-bold">Daily Grand Prix, {dateLabel}</p>
                  <h1
                    className="display mt-1 whitespace-nowrap leading-[0.86]"
                    // the circuit's name always fits on one line, like the title of a poster
                    style={{ fontSize: `min(150px, calc((100cqw - 4.5rem) / ${(circuit.location.length * 0.66).toFixed(2)}))` }}
                  >
                    {circuit.location}
                  </h1>
                </div>
                <PosterPhoto index={dayNumber} className="-mt-px h-[240px] sm:h-[460px]" position="center 65%" />
                <div className="flex flex-wrap items-end justify-between gap-4 bg-ink p-5 sm:absolute sm:inset-x-9 sm:bottom-8 sm:bg-transparent sm:p-0">
                  <Link
                    to="/play/daily"
                    className="rounded-full bg-cream px-7 py-4 font-display text-xl font-black text-ink no-underline shadow-[4px_5px_0_#2A1D17] hover:bg-sun sm:text-2xl"
                  >
                    {daily ? "See today's result" : "Race today's lap"}
                  </Link>
                  {daily && (
                    <p className="max-w-[30ch] text-base font-medium sm:rounded sm:bg-ink/80 sm:px-3 sm:py-2">
                      Your lap today: <span className="timing text-xl text-sun">{formatLap(daily.lapMs)}</span>
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          <aside aria-label="Pick your race" className="flex min-w-0 flex-[1_1_380px] flex-col gap-5">
            <h2 className="display text-4xl sm:text-5xl">Pick your race</h2>
            <ul className="grid grid-cols-2 gap-4">
              {MODES.map((m) => (
                <li key={m.to} className="flex">
                  <Link
                    to={m.to}
                    className={`flex h-full w-full flex-col overflow-hidden no-underline shadow-[0_0_0_6px_#E4D9C3] hover:-translate-y-1 hover:shadow-[0_0_0_6px_#E4D9C3,6px_8px_0_6px_rgba(42,29,23,0.25)] ${m.bg}`}
                  >
                    <img src={m.img} alt="" loading="lazy" decoding="async" className="block aspect-[3/2] w-full object-cover" />
                    <span className="flex-1 bg-ink px-3.5 py-2.5 text-sm leading-snug text-cream">{m.line}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="sheet p-4 sm:p-5">
              <p className="display text-3xl">Race friends</p>
              <p className="mt-1 text-sm text-dust">Up to 8 cars on one circuit, live.</p>
              <form
                className="mt-3 flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (code.length === 5) nav(`/grid/${code}`)
                }}
              >
                <label className="flex flex-col text-sm font-medium text-dust">
                  Room code
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
                    placeholder="ABC12"
                    autoCapitalize="characters"
                    className="timing mt-1 h-12 w-36 border-2 border-dashed border-ink bg-transparent px-3 text-2xl tracking-[0.2em] text-ink outline-none focus:border-solid"
                  />
                </label>
                <button type="submit" disabled={code.length !== 5} className={`${linkButton.go} disabled:opacity-50`}>
                  Join
                </button>
                <Link to="/grid" className={linkButton.ghost}>
                  Open a room
                </Link>
              </form>
            </div>
          </aside>
        </div>
      </main>
    </>
  )
}