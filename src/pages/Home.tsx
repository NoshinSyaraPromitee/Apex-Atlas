import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ResumeCard from '../components/ResumeCard'
import { clearRun, loadRun } from '../lib/resume'
import LightsLoader from '../components/LightsLoader'
import InstallApp from '../components/InstallApp'
import PosterPhoto from '../components/PosterPhoto'
import DailyNews from '../components/DailyNews'
import { ErrorFlag, TopBar, linkButton, useCircuits } from '../components/ui'
import { formatLap, pickCircuitIndex, readDaily, todayKey } from '../lib/quiz'

/* Cloudinary resizes and recompresses on the fly: f_auto sends WebP/AVIF to browsers that take them,
   q_auto picks the lightest quality that still looks right, w_ sets the width. So a card downloads
   a small picture sized for the screen instead of the full-size PNG. */
const CLD = 'https://res.cloudinary.com/nwq5sdgj/image/upload'
const cld = (file: string, w: number) => `${CLD}/f_auto,q_auto,w_${w}/${file}`
const CARD_WIDTHS = [320, 480, 640, 960]

type ModeCard = { to: string; line: string; file?: string; local?: string }
const MODES: ModeCard[] = [
  { to: '/play/flags', line: 'Name the flag. Territories too.', file: 'apex-atlas/cards/flags' },
  { to: '/play/capitals', line: 'Countries and capitals, both ways.', file: 'apex-atlas/cards/capitals' },
  { to: '/play/pin', line: 'Tap the country on the map.', file: 'apex-atlas/cards/pin-the-map' },
  { to: '/explore', line: 'Fly to every Grand Prix circuit.', file: 'apex-atlas/cards/tracks' },
  { to: '/play/cars', line: 'Guess the car: F1 legends and road icons. On Hard, type the name.', local: 'https://res.cloudinary.com/nwq5sdgj/image/upload/f_auto,q_auto,w_640/apex-atlas/posters/race-3' },
]

/** The race menu laid out as a starting grid: two staggered rows of painted grid boxes with a
    dashed line down the middle, P1 on pole. The selected card (hover, keyboard focus, or pole by
    default) pulls forward, gets its colour back and lights its label; the rest wait in black and white. */
function ModeCards() {
  const [sel, setSel] = useState(0)
  return (
    <ol className="relative grid grid-cols-2 gap-x-5 gap-y-11 pb-14 pt-7 sm:gap-x-8">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-l-[3px] border-dashed border-ink/30" />
      {MODES.map((m, i) => {
        const on = sel === i
        return (
          <li key={m.to} className={`grid-slot !p-2 sm:!p-2.5 ${i % 2 ? 'translate-y-14' : ''}`} style={{ zIndex: on ? 10 : 1 }}>
            <span aria-hidden className="timing pointer-events-none absolute -top-8 left-0 text-2xl text-ink/55">
              P{i + 1}
            </span>
            <Link
              to={m.to}
              onMouseEnter={() => setSel(i)}
              onFocus={() => setSel(i)}
              className="block overflow-hidden border-[3px] border-poster bg-ink no-underline duration-300 ease-out"
              style={{
                transform: on ? 'translateY(-6px) rotate(-1.5deg)' : 'none',
                boxShadow: on ? '0 0 0 3px #F1E6CE, 6px 9px 0 3px rgba(42,29,23,0.35)' : 'none',
              }}
            >
              <span className="block aspect-[4/3] overflow-hidden">
                <img
                  src={m.file ? cld(m.file, 640) : m.local}
                  srcSet={m.file ? CARD_WIDTHS.map((w) => `${cld(m.file!, w)} ${w}w`).join(', ') : undefined}
                  sizes={m.file ? '(max-width: 640px) 44vw, 250px' : undefined}
                  alt=""
                  width={640}
                  height={480}
                  decoding="async"
                  fetchPriority={i < 2 ? 'high' : 'auto'}
                  className={`block h-full w-full object-cover transition-[filter] duration-300 ${on ? '' : 'brightness-90 contrast-125 grayscale'}`}
                />
              </span>
              <span className={`block px-3 py-2.5 text-sm leading-snug transition-colors duration-300 ${on ? 'bg-poster font-bold text-cream' : 'bg-ink text-cream/75'}`}>
                {m.line}
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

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
  // a lap left unfinished
  const [run, setRun] = useState(loadRun)

  return (
    <>
      <TopBar />
      <ExitGuard />
      <main className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-6 sm:pt-8">
        {run && (
          <ResumeCard
            run={run}
            className="mb-8 max-w-xl"
            onResume={() => nav(run.path, { state: { resume: true } })}
            onDiscard={() => {
              clearRun()
              setRun(null)
            }}
          />
        )}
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
                <DailyNews fallback={<PosterPhoto index={dayNumber} className="-mt-px h-[240px] sm:h-[460px]" position="center 65%" />} />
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
            <ModeCards />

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
                    className="timing mt-1 h-12 w-36 border-2 border-dashed border-ink bg-transparent px-3 text-2xl tracking-[0.2em] text-ink focus:border-solid"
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

            <InstallApp />
          </aside>
        </div>

        <footer className="mt-14 border-t-2 border-ink pt-4 text-sm text-dust">
          <p>
            Unofficial fan game, not associated with Formula 1.{' '}
            <Link to="/about" className="font-bold text-ink underline underline-offset-4 hover:text-poster">
              About
            </Link>{' '}
            <Link to="/legal" className="ml-2 font-bold text-ink underline underline-offset-4 hover:text-poster">
              Privacy, terms and credits
            </Link>
          </p>
          <p className="mt-1">
            This site is protected by reCAPTCHA and the Google{' '}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
              Privacy Policy
            </a>{' '}
            and{' '}
            <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
              Terms of Service
            </a>{' '}
            apply.
          </p>
        </footer>
      </main>
    </>
  )
}

/** Back on the first page of the visit (which would leave the site, or close the installed app) asks first. */
function ExitGuard() {
  const location = useLocation()
  const [ask, setAsk] = useState(false)
  const [closed, setClosed] = useState(false)
  const exiting = useRef(false)
  const stay = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (location.key !== 'default') return // reached from inside the game: Back just goes back
    // one extra history entry at the same address, so Back lands here and can ask
    if (!history.state?.apexExit) history.pushState({ ...history.state, apexExit: true }, '')
    const onPop = () => {
      if (!exiting.current && !history.state?.apexExit) setAsk(true)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [location.key])

  useEffect(() => {
    if (!ask) return
    stay.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && keepPlaying()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ask])

  const keepPlaying = () => {
    history.pushState({ ...history.state, apexExit: true }, '')
    setAsk(false)
  }
  const exit = () => {
    exiting.current = true
    window.close() // closes the installed app where the system allows it
    history.back() // otherwise leaves the site
    // still here: there is nothing to go back to
    setTimeout(() => setClosed(true), 400)
  }

  if (!ask) return null
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-ink/60 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="exit-title" className="sheet w-full max-w-sm p-5">
        <h2 id="exit-title" className="display text-4xl">
          {closed ? 'You can close the app now' : 'Exit Apex Atlas?'}
        </h2>
        <p className="mt-2">{closed ? 'Your streak and laps are kept on this device.' : 'Your streak and laps stay on this device.'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!closed && (
            <button onClick={exit} className={linkButton.go}>
              Exit
            </button>
          )}
          <button ref={stay} onClick={keepPlaying} className={linkButton.ghost}>
            {closed ? 'Back to the game' : 'Keep playing'}
          </button>
        </div>
      </div>
    </div>
  )
}
