import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import CircuitTrace from '../components/CircuitTrace'
import LevelPicker from '../components/LevelPicker'
import LightsLoader from '../components/LightsLoader'
import RaceScreen, { type LapResult } from '../components/RaceScreen'
import Results from '../components/Results'
import CarSetPicker, { carSetTitle } from '../components/CarSetPicker'
import PersonalBoard from '../components/PersonalBoard'
import AllFlags from '../components/AllFlags'
import ResumeCard from '../components/ResumeCard'
import { clearRun, loadRun, saveRun, type SavedRun } from '../lib/resume'
import { BackLink, Button, ErrorFlag, TopBar, linkButton, useCircuits } from '../components/ui'
import { saveCarSet, savedCarSet, type CarSet } from '../lib/cars'
import { logLap, saveLap, type BestLap } from '../lib/scores'
import { WALL_COUNT, saveAll, saveFilter, savedAll, savedFilter, type FlagFilter, type WallKind } from '../lib/allflags'
import { report } from '../lib/monitor'
import { getName, online, saveName, submitDaily, topDaily, myId, type DailyEntry } from '../lib/firebase'
import {
  LEVELS,
  MODE_INFO,
  QUESTIONS_PER_LAP,
  buildLap,
  formatLap,
  pickCircuitIndex,
  prepareCarLap,
  readDaily,
  saveLevel,
  savedLevel,
  todayKey,
  writeDaily,
  type Level,
  type Mode,
  type Question,
} from '../lib/quiz'

const MODES: Mode[] = ['flags', 'capitals', 'pin', 'cars', 'daily']
const ghost = linkButton.ghost

export default function Play() {
  const nav = useNavigate()
  const { mode: raw } = useParams()
  const mode = (MODES.includes(raw as Mode) ? raw : 'flags') as Mode
  const isDaily = mode === 'daily'
  const isCars = mode === 'cars'
  const day = todayKey()
  const { circuits, error } = useCircuits()

  // the Daily Grand Prix is always Medium so the leaderboard is fair
  const [pickedLevel, setPickedLevel] = useState<Level>(savedLevel())
  const level: Level = isDaily ? 'medium' : pickedLevel
  // Guess the car: road cars, F1 cars or both
  const [carSet, setCarSet] = useState<CarSet>(savedCarSet())
  // Flag sprint and Capitals: every flag (or capital) on one page, with or without territories
  const wallKind: WallKind | null = mode === 'flags' || mode === 'capitals' ? mode : null
  const [pickedAll, setPickedAll] = useState(() => (wallKind ? savedAll(wallKind) : false))
  const allFlags = !!wallKind && pickedAll
  const [flagFilter, setFlagFilter] = useState<FlagFilter>(() => savedFilter(wallKind ?? 'flags'))

  // an unfinished lap of this race kept on the device: offered again here, or picked up at once
  // when the home page's "Resume" sent the player
  const location = useLocation()
  const path = `/play/${mode}`
  const [saved] = useState(() => (isDaily && readDaily(day) ? null : loadRun(path)))
  const autoResume = !!saved && (location.state as { resume?: boolean } | null)?.resume === true
  const [offer, setOffer] = useState(!!saved && !autoResume)
  const [resumed, setResumed] = useState<SavedRun | null>(autoResume ? saved : null)

  const [attempt, setAttempt] = useState(0)
  const seed = useMemo(() => (isDaily ? day : `${Date.now()}-${attempt}`), [isDaily, day, attempt])
  const built = useMemo(() => buildLap(mode, seed, level, QUESTIONS_PER_LAP, carSet), [mode, seed, level, carSet])

  // Guess the car: download the ten photos before the lights go out, so no one loses time to a slow image
  const [carLap, setCarLap] = useState<{ status: 'loading' | 'error' } | { status: 'ready'; questions: Question[] }>({ status: 'loading' })
  const [photoTry, setPhotoTry] = useState(0)
  useEffect(() => {
    if (!isCars) return
    let alive = true
    setCarLap({ status: 'loading' })
    prepareCarLap(built).then((qs) => alive && setCarLap(qs ? { status: 'ready', questions: qs } : { status: 'error' }))
    return () => {
      alive = false
    }
  }, [isCars, built, photoTry])
  const questions = isCars ? (carLap.status === 'ready' ? carLap.questions : []) : built
  const waitingForPhotos = isCars && carLap.status !== 'ready'
  // the lap on track: a resumed one keeps its own questions and circuit
  const lapSeed = resumed?.seed ?? seed
  const lapQuestions = resumed?.questions ?? questions
  const circuit = circuits ? circuits[pickCircuitIndex(lapSeed, circuits.length)] : null

  const [stage, setStage] = useState<'grid' | 'race' | 'done' | 'wall'>(() => (autoResume ? 'race' : isDaily && readDaily(day) ? 'done' : 'grid'))
  const [result, setResult] = useState<LapResult | null>(() => (isDaily ? readDaily(day) : null))
  const [name, setName] = useState(getName())
  // this device's best laps for the same race type, level (and cars), with the lap just finished
  const [board, setBoard] = useState<{ laps: BestLap[]; at: number } | null>(null)

  useEffect(() => {
    document.title = `${MODE_INFO[mode].title} | Apex Atlas`
  }, [mode])

  // Daily Grand Prix: connect to the leaderboard while the player is on the grid and racing
  // (sign-in, the App Check proof and the database link take a few seconds on a slow network),
  // so the timing sheet is ready the moment the lap ends
  useEffect(() => {
    if (isDaily && online) topDaily(day).catch(() => {})
  }, [isDaily, day])
  // the daily lap being saved to the leaderboard
  const [submitted, setSubmitted] = useState<Promise<void> | null>(null)

  if (error) return <><TopBar /><ErrorFlag message={error} /></>
  if (!circuit) return <><TopBar /><LightsLoader label="Rolling out the circuit" /></>

  const finish = (r: LapResult) => {
    clearRun()
    setResult(r)
    setStage('done')
    if (isDaily) {
      writeDaily(day, r)
      logLap({ at: Date.now(), mode: 'daily', lapMs: r.lapMs, correct: r.correct })
      if (online) {
        const p = submitDaily(day, { name: name.trim() || 'Anonymous driver', lapMs: r.lapMs, correct: r.correct })
        p.catch((e) => report(e, 'daily submit'))
        setSubmitted(p)
      }
    } else {
      const at = Date.now()
      setBoard({ laps: saveLap(resumed?.boardKey ?? boardKey, { lapMs: r.lapMs, correct: r.correct, at }), at })
    }
  }
  const boardKey = isCars ? `${mode}:${carSet}:${level}` : `${mode}:${level}`
  const label = isCars ? `${MODE_INFO[mode].title} | ${carSetTitle(carSet)} | ${LEVELS[level].title}` : `${MODE_INFO[mode].title} | ${LEVELS[level].title}`
  const lapLabel = resumed?.label ?? label
  const lapPenalty = resumed?.penaltyMs ?? LEVELS[level].penaltyMs
  const newLap = (to: 'grid' | 'race') => {
    clearRun()
    setResumed(null)
    setOffer(false)
    setAttempt((a) => a + 1)
    setResult(null)
    setBoard(null)
    setStage(to)
  }

  return (
    <>
      <TopBar />
      {stage === 'grid' && (
        <main className="mx-auto grid max-w-5xl items-center gap-x-8 gap-y-4 p-4 sm:p-8 lg:grid-cols-2">
          <BackLink className="lg:col-span-2" />
          <CircuitTrace circuit={circuit} sectors={QUESTIONS_PER_LAP} className="mx-auto w-full max-w-[300px] sm:max-w-[420px]" />
          <div>
            <p className="text-dust">{circuit.name}, {(circuit.length / 1000).toFixed(3)} km</p>
            <h1 className="display mt-1 text-6xl">{MODE_INFO[mode].title}</h1>

            {isCars && (
              <div className="mt-6">
                <CarSetPicker
                  value={carSet}
                  onChange={(c) => {
                    setCarSet(c)
                    saveCarSet(c)
                  }}
                />
              </div>
            )}

            {offer && saved && (
              <ResumeCard
                run={saved}
                className="mt-6 max-w-md"
                onResume={() => {
                  setResumed(saved)
                  setOffer(false)
                  setStage('race')
                }}
                onDiscard={() => {
                  clearRun()
                  setOffer(false)
                }}
              />
            )}

            <div className="mt-6 max-w-md">
              {isDaily ? (
                <p className="sheet px-4 py-3">Everyone races the daily lap on Medium, so lap times are comparable.</p>
              ) : (
                <LevelPicker
                  value={pickedLevel}
                  onChange={(l) => {
                    setPickedLevel(l)
                    saveLevel(l)
                    setPickedAll(false)
                    if (wallKind) saveAll(wallKind, false)
                  }}
                  allFlags={allFlags}
                  allLabel={wallKind === 'capitals' ? 'All capitals' : 'All flags'}
                  onAllFlags={
                    wallKind
                      ? () => {
                          setPickedAll(true)
                          saveAll(wallKind, true)
                        }
                      : undefined
                  }
                />
              )}
            </div>

            {allFlags && (
              <fieldset className="mt-6 max-w-md">
                <legend className="display mb-3 text-2xl">{wallKind === 'capitals' ? 'Which capitals?' : 'Which flags?'}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(['countries', 'territories'] as const).map((f) => (
                    <label
                      key={f}
                      className={`flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-ink px-2 py-1 text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-sea ${
                        flagFilter === f ? 'bg-ink text-cream' : 'hover:bg-sun'
                      }`}
                    >
                      <input
                        type="radio"
                        name="flagfilter"
                        value={f}
                        checked={flagFilter === f}
                        onChange={() => {
                          setFlagFilter(f)
                          saveFilter(wallKind ?? 'flags', f)
                        }}
                        className="sr-only"
                      />
                      <span className="font-bold">{f === 'countries' ? 'Without territories' : 'With territories'}</span>
                      <span className="text-sm">
                        {WALL_COUNT[wallKind ?? 'flags'][f]} {wallKind === 'capitals' ? 'capitals' : 'flags'}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {isDaily && online && (
              <label className="mt-6 block max-w-xs">
                <span className="text-sm text-dust">Name on the leaderboard</span>
                <input
                  value={name}
                  maxLength={16}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => saveName(name.trim())}
                  className="mt-1 block min-h-12 w-full border-2 border-line bg-tarmac px-3 text-lg outline-none focus:border-marshal"
                  placeholder="Mahriz Hossain"
                />
              </label>
            )}
            {isCars && carLap.status === 'error' && (
              <p role="alert" className="sheet mt-6 max-w-md px-4 py-3">
                The car photos didn't load. Check your internet connection, then{' '}
                <button onClick={() => setPhotoTry((t) => t + 1)} className="font-bold text-poster underline underline-offset-4 hover:text-ink">
                  try again
                </button>
                .
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                loading={isCars && carLap.status === 'loading'}
                disabled={waitingForPhotos}
                onClick={() => {
                  saveName(name.trim())
                  if (!allFlags) {
                    // a new lap replaces any unfinished one
                    clearRun()
                    setOffer(false)
                    setResumed(null)
                  }
                  setStage(allFlags ? 'wall' : 'race')
                }}
              >
                {isCars && carLap.status === 'loading' ? 'Loading the car photos' : 'Start'}
              </Button>
            </div>
          </div>
        </main>
      )}
      {stage === 'wall' && wallKind && <AllFlags key={`${wallKind}-${flagFilter}`} kind={wallKind} filter={flagFilter} onBack={() => setStage('grid')} />}
      {stage === 'race' && (
        <RaceScreen
          key={lapSeed}
          questions={lapQuestions}
          circuit={circuit}
          onFinish={finish}
          penaltyMs={lapPenalty}
          levelLabel={lapLabel}
          initial={resumed ? { sectors: resumed.sectors, lapMs: resumed.lapMs } : undefined}
          onSnapshot={(s) =>
            saveRun({
              path,
              label: lapLabel,
              boardKey: resumed?.boardKey ?? boardKey,
              penaltyMs: lapPenalty,
              seed: lapSeed,
              questions: lapQuestions,
              sectors: s.sectors,
              lapMs: s.lapMs,
              savedAt: Date.now(),
            })
          }
          onQuit={() => {
            clearRun()
            if (isDaily) nav('/')
            else newLap('grid')
          }}
          onRestart={isDaily ? undefined : () => newLap('race')}
        />
      )}
      {stage === 'done' && result && (
        <Results
          top={<BackLink />}
          place={circuit.location}
          label={lapLabel}
          result={result}
          questions={lapQuestions}
          extra={isDaily ? <DailyBoard day={day} mine={{ name: name.trim() || 'Anonymous driver', lapMs: result.lapMs, correct: result.correct }} submitted={submitted} /> : board ? <PersonalBoard laps={board.laps} thisLap={board.at} label={lapLabel} /> : null}
          actions={
            <>
              {isDaily ? (
                <Link to="/play/flags" className={ghost}>
                  Practise with Flag sprint
                </Link>
              ) : (
                <>
                  <Button onClick={() => newLap('race')}>Race another lap</Button>
                  <button onClick={() => newLap('grid')} className={ghost}>
                    {isCars ? 'Change cars or level' : 'Change level'}
                  </button>
                </>
              )}
            </>
          }
        />
      )}
    </>
  )
}

type DailyRow = DailyEntry & { id: string }
/** the board with this player's lap in its place, so their position shows before the save comes back */
function withMine(rows: DailyRow[], mine: DailyEntry, id: string) {
  return [...rows.filter((r) => r.id !== id), { id, ...mine }].sort((a, b) => a.lapMs - b.lapMs).slice(0, 10)
}

function DailyBoard({ day, mine, submitted }: { day: string; mine: DailyEntry; submitted: Promise<void> | null }) {
  const [rows, setRows] = useState<DailyRow[] | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    if (!online) return
    let alive = true
    // the board as it is now (already fetched while racing, so usually instant)...
    topDaily(day)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setErr(true))
    // ...and again once this lap is saved, for the final positions
    submitted
      ?.then(() => topDaily(day, true))
      .then((r) => alive && setRows(r))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [day, submitted])
  const me = myId || 'me'
  const shown = rows ? withMine(rows, mine, me) : null
  return (
    <section className="sheet mt-8 p-4 sm:p-6">
      <h3 className="display text-3xl">Today's timing sheet</h3>
      {!online && <p className="mt-2 text-dust">The global leaderboard turns on once Firebase is connected. Come back tomorrow for a new circuit.</p>}
      {online && !shown && !err && <LightsLoader label="Fetching lap times" />}
      {err && <p className="mt-2 text-dust">Lap times didn't load. Check your connection and reopen this page.</p>}
      {shown && (
        <ol className="mt-3 border-t-[3px] border-ink">
          {shown.map((r, i) => (
            <li key={r.id} className={`flex items-center gap-4 border-b border-line/60 py-2 ${r.id === me ? 'bg-sun/40' : ''}`}>
              <span className="timing w-8 text-2xl">P{i + 1}</span>
              <span className="flex-1 truncate font-semibold">{r.name}</span>
              <span className="text-sm text-dust">{r.correct}/10</span>
              <span className="timing text-xl">{formatLap(r.lapMs)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}