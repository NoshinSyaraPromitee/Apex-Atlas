import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import type { Circuit, Country } from '../lib/data'
import { formatLap, type Question } from '../lib/quiz'
import { distanceKm } from '../lib/geo'
import { checkTyped } from '../lib/typed'
import { sfx } from '../lib/sound'
import CircuitTrace, { type Car } from './CircuitTrace'
import PinMap from './PinMap'
import { Flag, Mark, preloadFlags } from './ui'

export type SectorResult = { ok: boolean; ms: number; picked: string; note?: string }
export type LapResult = { lapMs: number; correct: number; sectors: SectorResult[] }

type Props = {
  questions: Question[]
  circuit: Circuit
  opponents?: Car[]
  myColor?: string
  onProgress?: (p: { answered: number; correct: number; lapMs: number; done: boolean }) => void
  onFinish: (r: LapResult) => void
  /** seconds added for a wrong answer, in ms */
  penaltyMs?: number
  /** label shown in the control bar, e.g. "Medium" */
  levelLabel?: string
  onQuit: () => void
  /** omit to hide the Restart button (daily challenge) */
  onRestart?: () => void
  restartLabel?: string
  /** a lap picked up again: the sectors already answered and the lap time so far */
  initial?: { sectors: SectorResult[]; lapMs: number }
  /** called after each answer, and when the page is hidden or left, so the lap can be resumed later */
  onSnapshot?: (s: { sectors: SectorResult[]; lapMs: number }) => void
}

// how many races are on screen; the extra history entry that catches the Back button is removed when none are
let activeGuards = 0

export default function RaceScreen({
  questions,
  circuit,
  opponents = [],
  myColor = '#F2A23A',
  onProgress,
  onFinish,
  penaltyMs = 5000,
  levelLabel,
  onQuit,
  onRestart,
  restartLabel = 'Restart lap',
  initial,
  onSnapshot,
}: Props) {
  const [confirm, setConfirm] = useState<'quit' | 'restart' | 'leave' | null>(null)
  const [phase, setPhase] = useState<'lights' | 'racing'>('lights')
  const [lights, setLights] = useState(0)
  const [idx, setIdx] = useState(initial?.sectors.length ?? 0)
  const [sectors, setSectors] = useState<SectorResult[]>(initial?.sectors ?? [])
  const [feedback, setFeedback] = useState<SectorResult | null>(null)
  const [now, setNow] = useState(0)
  const qStart = useRef(0)
  const total = useRef(initial?.lapMs ?? 0)
  const feedbackBar = useRef<HTMLDivElement>(null)

  /* download this lap's flags while the start lights count down */
  useEffect(() => {
    preloadFlags(questions.filter((x) => x.kind === 'flag' || x.kind === 'capital').map((x) => x.country.cca2))
  }, [questions])

  /* start gantry: five lights, random hold, lights out */
  useEffect(() => {
    if (phase !== 'lights') return
    const timers: number[] = []
    for (let i = 1; i <= 5; i++)
      timers.push(
        window.setTimeout(() => {
          setLights(i)
          sfx.light()
        }, i * 700),
      )
    timers.push(
      window.setTimeout(
        () => {
          setLights(0)
          sfx.go()
          qStart.current = performance.now()
          setPhase('racing')
        },
        5 * 700 + 500 + Math.random() * 900,
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [phase])

  /* running clock */
  useEffect(() => {
    if (phase !== 'racing') return
    const id = setInterval(() => setNow(performance.now()), 47)
    return () => clearInterval(id)
  }, [phase])

  const q = questions[idx]
  const answered = sectors.length
  const liveLap = total.current + (phase === 'racing' && !feedback ? Math.max(0, now - qStart.current) : 0)

  const commit = useCallback(
    (ok: boolean, picked: string, note?: string) => {
      if (feedback || phase !== 'racing') return
      const elapsed = performance.now() - qStart.current
      const ms = Math.round(elapsed + (ok ? 0 : penaltyMs))
      total.current += ms
      const r: SectorResult = { ok, ms, picked, note }
      ok ? sfx.correct() : sfx.wrong()
      const next = [...sectors, r]
      setSectors(next)
      setFeedback(r)
      const done = next.length === questions.length
      if (!done) onSnapshot?.({ sectors: next, lapMs: total.current })
      onProgress?.({ answered: next.length, correct: next.filter((s) => s.ok).length, lapMs: total.current, done })
      window.setTimeout(
        () => {
          setFeedback(null)
          if (done) onFinish({ lapMs: total.current, correct: next.filter((s) => s.ok).length, sectors: next })
          else {
            setIdx((i) => i + 1)
            qStart.current = performance.now()
          }
        },
        holdMs(q),
      )
    },
    [feedback, phase, sectors, questions.length, onProgress, onFinish, onSnapshot, q, penaltyMs],
  )

  /* keep the lap so far, the time on the current question included, when the page is hidden or left */
  const latest = useRef({ sectors, phase, feedback })
  latest.current = { sectors, phase, feedback }
  const snapshot = useCallback(() => {
    const { sectors: s, phase: p, feedback: f } = latest.current
    if (s.length === questions.length) return
    const pending = p === 'racing' && !f ? Math.max(0, performance.now() - qStart.current) : 0
    onSnapshot?.({ sectors: s, lapMs: Math.round(total.current + pending) })
  }, [onSnapshot, questions.length])
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && snapshot()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', snapshot)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', snapshot)
    }
  }, [snapshot])

  /* leaving mid-race asks first: Back, a link in the top bar, or closing the tab */
  const nav = useNavigate()
  const leaveTo = useRef<string | null>(null) // a page, or null for Back
  const leaving = useRef(false)
  useEffect(() => {
    activeGuards++
    // one extra history entry at the same address, so Back lands here and can ask
    if (!history.state?.apexRace) history.pushState({ ...history.state, apexRace: true }, '')
    const onPop = () => {
      if (leaving.current) return
      history.pushState({ ...history.state, apexRace: true }, '')
      leaveTo.current = null
      setConfirm('leave')
    }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || leaving.current || a.target === '_blank' || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
      const url = new URL(a.href)
      if (url.origin !== location.origin) return
      e.preventDefault()
      e.stopPropagation()
      leaveTo.current = url.pathname + url.search
      setConfirm('leave')
    }
    const onUnload = (e: BeforeUnloadEvent) => {
      if (leaving.current) return
      e.preventDefault()
      e.returnValue = '' // the browser shows its own "Leave site?" question
    }
    window.addEventListener('popstate', onPop)
    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      activeGuards--
      window.removeEventListener('popstate', onPop)
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onUnload)
      // the race ended on this page: take the extra entry away again
      setTimeout(() => {
        if (activeGuards === 0 && history.state?.apexRace) history.back()
      }, 0)
    }
  }, [])
  const leave = () => {
    snapshot()
    leaving.current = true
    if (leaveTo.current) nav(leaveTo.current)
    else history.go(-2) // past the extra entry, to where Back was going
  }

  const pickPin = useCallback(
    (c: Country | null, at: [number, number]) => {
      if (confirm) return
      const ok = c?.cca2 === q.country.cca2
      const km = Math.round(distanceKm(at, q.country.latlng))
      commit(ok, c?.name ?? 'open water', ok ? undefined : `${km.toLocaleString()} km from ${q.country.name}`)
    },
    [commit, q, confirm],
  )

  /* keep the answer in view on small screens */
  useEffect(() => {
    if (feedback) feedbackBar.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [feedback])

  /* keyboard: 1-4 to answer */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (confirm) return
      if (q?.choices.length && n >= 1 && n <= q.choices.length) commit(q.choices[n - 1] === q.answer, q.choices[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q, commit, confirm])

  const cars: Car[] = [
    ...opponents,
    { id: 'me', color: myColor, label: 'You', progress: answered / questions.length, me: true },
  ]
  const isPin = q?.kind === 'pin'

  const ctrl =
    'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 font-display text-base font-bold'

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-5 p-3 pb-8 sm:p-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-9">
      {/* race controls */}
      <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
        {levelLabel && <span className="rounded-md border-2 border-ink px-3 py-1 text-sm font-bold">{levelLabel}</span>}
        <div className="flex-1" />
        {confirm ? (
          <div role="alertdialog" aria-label="Confirm" className="sheet flex flex-wrap items-center gap-2 px-3 py-2">
            <span className="font-medium">
              {confirm === 'leave'
                ? onSnapshot
                  ? 'Leave the race? You can resume this lap later.'
                  : 'Leave the race? Your lap will not count.'
                : confirm === 'quit'
                  ? 'Quit this lap? Your time will not count.'
                  : `${restartLabel}? Your time so far is lost.`}
            </span>
            <button
              onClick={() => {
                const c = confirm
                setConfirm(null)
                if (c === 'leave') leave()
                else if (c === 'quit') onQuit()
                else onRestart?.()
              }}
              className={`${ctrl} bg-poster text-cream hover:bg-[#b8320f] hover:shadow-[0_0_0_2px_#2A1D17]`}
            >
              {confirm === 'leave' ? 'Leave' : confirm === 'quit' ? 'Quit' : 'Restart'}
            </button>
            <button onClick={() => setConfirm(null)} className={`${ctrl} border-2 border-ink hover:bg-ink hover:text-cream`}>
              Keep racing
            </button>
          </div>
        ) : (
          <>
            {onRestart && (
              <button onClick={() => setConfirm('restart')} className={`ico-spin ${ctrl} border-2 border-ink hover:bg-ink hover:text-cream`}>
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden>
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                <span className="max-sm:sr-only">{restartLabel}</span>
              </button>
            )}
            <button onClick={() => setConfirm('quit')} className={`ico-nudge ${ctrl} bg-ink text-cream hover:bg-poster`}>
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden>
                <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11" />
              </svg>
              Quit
            </button>
          </>
        )}
      </div>

      {/* track + timing: a printed timing sheet (beside the poster on desktop, a strip above it on phones) */}
      <section aria-label="Race progress" className="sheet flex min-w-0 items-center gap-3 p-3 max-lg:order-1 lg:order-2 lg:flex-col lg:items-stretch lg:gap-2 lg:p-6">
        <div className="hidden items-baseline justify-between lg:flex">
          <h2 className="display truncate text-4xl">{circuit.location}</h2>
          <span className="shrink-0 text-sm text-dust">{(circuit.length / 1000).toFixed(3)} km</span>
        </div>
        <CircuitTrace circuit={circuit} cars={cars} sectors={questions.length} className="w-24 shrink-0 lg:mx-auto lg:w-full lg:max-w-[420px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="hidden text-sm text-dust lg:block">Lap time</p>
          <p className="timing text-4xl leading-none lg:text-6xl" aria-label="Lap time">
            {formatLap(liveLap)}
          </p>
          {feedback && q?.kind === 'car' && <p className="text-sm font-bold text-poster">Clock paused</p>}
          <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${questions.length}, 1fr)` }} aria-label="Sectors">
            {questions.map((_, i) => {
              const s = sectors[i]
              const bg = s ? (s.ok ? 'bg-olive' : 'bg-poster') : i === idx && phase === 'racing' ? 'bg-sun shadow-[0_0_0_2px_#2A1D17]' : 'bg-[#cdbfa4]'
              return <li key={i} className={`h-2.5 lg:h-3.5 ${bg}`} aria-label={`Sector ${i + 1}: ${s ? (s.ok ? 'clean' : 'pit stop') : 'to go'}`} />
            })}
          </ol>
          <p className="truncate text-xs text-dust lg:hidden">{circuit.name}</p>
        </div>
      </section>

      {/* the question, printed on the poster */}
      <section aria-live="polite" className="poster poster-sky relative flex min-h-[460px] min-w-0 flex-col overflow-hidden text-cream max-lg:order-2 lg:order-1 lg:min-h-[620px]">
        {phase === 'lights' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 py-10">
            <div className="flex gap-2 rounded-lg bg-ink p-3 sm:gap-3">
              {Array.from({ length: 5 }, (_, i) => (
                <span
                  key={i}
                  className="size-10 rounded-full sm:size-14"
                  style={{
                    background: i < lights ? '#FF3B1F' : '#4a2016',
                    boxShadow: i < lights ? '0 0 22px 4px rgba(255,59,31,.7)' : 'inset 0 0 0 3px #1a120e',
                  }}
                />
              ))}
            </div>
            <p className="display text-center text-5xl sm:text-6xl">{lights < 5 ? 'Get ready' : 'Wait for lights out'}</p>
            <p className="max-w-[40ch] text-center text-lg font-bold">
              {questions.some((x) => x.typed)
                ? `Type each answer and press Enter${questions.some((x) => x.kind === 'pin') ? ', or tap the map when asked' : ''}.`
                : 'Tap an answer, or press its number key.'}{' '}
              A wrong answer is a {penaltyMs / 1000}-second pit stop.
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={idx}
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -40, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="flex flex-1 flex-col"
            >
              <div className="px-5 pt-5 sm:px-8 sm:pt-7">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-lg font-bold">
                    Sector {idx + 1} of {questions.length}
                  </p>
                  {!q.country.independent && q.kind === 'flag' && (
                    <span className="rounded-full bg-cream px-2.5 text-sm font-bold text-sea">{q.country.tag ?? 'Territory'}</span>
                  )}
                </div>
                <Prompt q={q} />
              </div>
              {isPin ? (
                <div className="mt-4 h-[52vh] min-h-[300px] border-t-4 border-ink lg:h-[440px]">
                  <PinMap target={q.country} locked={!!feedback} onPick={pickPin} />
                </div>
              ) : q.typed ? (
                <TypedAnswer
                  key={idx}
                  kind={q.kind}
                  disabled={!!feedback || !!confirm}
                  onSubmit={(text) => commit(checkTyped(q, text), text.trim() || 'no answer')}
                />
              ) : (
                <div className="mt-auto grid gap-2.5 bg-ink p-3.5 sm:grid-cols-2 sm:p-5">
                  {q.choices.map((c, i) => {
                    const state = feedback ? (c === q.answer ? 'right' : c === feedback.picked ? 'wrong' : 'dim') : 'idle'
                    return (
                      <button
                        key={c}
                        onClick={() => commit(c === q.answer, c)}
                        disabled={!!feedback || !!confirm}
                        className={`stub min-h-14 text-lg font-bold transition-[transform,opacity] ${
                          state === 'right'
                            ? '!bg-olive !text-cream shadow-[0_0_0_3px_#F1E6CE]'
                            : state === 'wrong'
                              ? '!bg-poster !text-cream shadow-[0_0_0_3px_#F1E6CE]'
                              : state === 'dim'
                                ? 'opacity-45'
                                : 'hover:-translate-y-0.5 hover:bg-sun'
                        }`}
                      >
                        <span className="stub-n text-xl">{i + 1}</span>
                        <span className="flex flex-1 items-center gap-2 px-4 py-2">
                          {(state === 'right' || state === 'wrong') && <Mark ok={state === 'right'} />}
                          {c}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <div ref={feedbackBar}>
                <AnimatePresence>
                  {feedback && q.kind === 'car' ? (
                    <CarAnswer key="car" q={q} feedback={feedback} penaltyMs={penaltyMs} holdMs={holdMs(q)} />
                  ) : feedback ? (
                    <motion.p
                      key="sector"
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={`px-5 py-3 font-display text-lg font-bold sm:px-8 ${feedback.ok ? 'bg-olive text-cream' : 'bg-cream text-poster'}`}
                    >
                      <Mark ok={feedback.ok} className="mr-2 size-5" />
                      {feedback.ok ? `Clean sector, ${(feedback.ms / 1000).toFixed(3)} s` : `Pit stop, +${(penaltyMs / 1000).toFixed(3)} s. ${feedback.note ?? `It was ${q.answer}.`}`}
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </section>
    </div>
  )
}

/** How long the answer stays up before the next sector. The clock is stopped for all of it. */
const holdMs = (q: Question) => (q.kind === 'car' ? 3000 : q.kind === 'pin' ? 1900 : 1100)

/** Guess the car: the right answer, big, under the photo, with a 3-second countdown to the next car. */
function CarAnswer({ q, feedback, penaltyMs, holdMs }: { q: Question; feedback: SectorResult; penaltyMs: number; holdMs: number }) {
  const [left, setLeft] = useState(Math.ceil(holdMs / 1000))
  useEffect(() => {
    const start = performance.now()
    const id = setInterval(() => setLeft(Math.max(1, Math.ceil((holdMs - (performance.now() - start)) / 1000))), 100)
    return () => clearInterval(id)
  }, [holdMs])
  const typedWrong = q.typed && !feedback.ok && feedback.picked !== 'no answer'
  return (
    <motion.div
      initial={{ y: 8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ opacity: 0 }}
      className={feedback.ok ? 'bg-olive text-cream' : 'bg-cream text-ink'}
    >
      <div className="flex items-start gap-4 px-5 py-4 sm:px-8">
        <div className="min-w-0 flex-1">
          <p className={`font-bold ${feedback.ok ? '' : 'text-poster'}`}>
            <Mark ok={feedback.ok} className="mr-1.5 size-5" />
            {feedback.ok ? `Clean sector, ${(feedback.ms / 1000).toFixed(3)} s` : `Pit stop, +${(penaltyMs / 1000).toFixed(3)} s`}
            {typedWrong && <span className="font-medium"> You typed "{feedback.picked}".</span>}
          </p>
          <p className="display mt-1 text-4xl leading-none sm:text-5xl">{q.answer}</p>
        </div>
        <p className="shrink-0 text-right text-sm font-bold" aria-live="off">
          Next car in
          <span className="timing block text-4xl leading-none">{left}</span>
        </p>
      </div>
      <motion.div
        aria-hidden
        className={`h-1.5 origin-left ${feedback.ok ? 'bg-cream' : 'bg-poster'}`}
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: holdMs / 1000, ease: 'linear' }}
      />
    </motion.div>
  )
}

function Prompt({ q }: { q: Question }) {
  const h = 'display mt-1 text-[40px] sm:text-6xl lg:text-7xl'
  if (q.kind === 'flag')
    return (
      <>
        <h1 className={h}>Whose flag is this?</h1>
        <div className="my-5 inline-block w-44 -rotate-2 bg-cream p-2 shadow-[5px_6px_0_#2A1D17] sm:my-7 sm:w-60">
          <Flag cca2={q.country.cca2} className="!shadow-none" />
        </div>
      </>
    )
  if (q.kind === 'capital')
    return (
      <>
        <h1 className={h}>What is the capital of {q.country.name}?</h1>
        <div className="my-5 inline-block w-24 -rotate-2 bg-cream p-1.5 shadow-[4px_5px_0_#2A1D17] sm:my-7 sm:w-28">
          <Flag cca2={q.country.cca2} className="!shadow-none" />
        </div>
      </>
    )
  if (q.kind === 'car')
    return (
      <>
        <h1 className={h}>Name this car</h1>
        {q.photo && (
          <figure className="my-5 max-w-[560px] sm:my-6">
            <div className="-rotate-1 bg-cream p-2 shadow-[5px_6px_0_#2A1D17]">
              <img src={q.photo.src} alt="The car to name" className="block aspect-[3/2] w-full object-cover" />
            </div>
            <figcaption className="mt-2 text-xs text-cream/80">
              Photo:{' '}
              <a href={q.photo.credit} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-sun">
                Wikimedia Commons
              </a>
            </figcaption>
          </figure>
        )}
      </>
    )
  if (q.kind === 'capital-reverse') return <h1 className={`${h} mb-6`}>{q.country.capital} is the capital of...</h1>
  return <h1 className={h}>Tap {q.country.name} on the map</h1>
}

const TYPED_LABEL: Record<Question['kind'], string> = {
  flag: 'Type the country',
  'capital-reverse': 'Type the country',
  capital: 'Type the capital city',
  car: 'Type the make and model',
  pin: '',
}

/** Hard: type the answer. Accents, capitals and small typos in long names are forgiven;
    another real place, or a car with a different number, is not. */
function TypedAnswer({ onSubmit, disabled, kind }: { onSubmit: (text: string) => void; disabled: boolean; kind: Question['kind'] }) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus({ preventScroll: true })
  }, [])
  return (
    <form
      className="mt-auto flex flex-wrap items-stretch gap-2.5 bg-ink p-3.5 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!disabled && text.trim()) onSubmit(text)
      }}
    >
      <label htmlFor="typed-answer" className="sr-only">
        {TYPED_LABEL[kind]}
      </label>
      <input
        id="typed-answer"
        ref={input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        maxLength={40}
        enterKeyHint="go"
        placeholder={TYPED_LABEL[kind]}
        className="min-h-14 min-w-0 flex-[1_1_240px] bg-cream px-4 text-lg font-bold text-ink outline-none placeholder:font-medium placeholder:text-dust focus:shadow-[0_0_0_3px_#F2A23A] disabled:opacity-60"
      />
      <button type="submit" disabled={disabled || !text.trim()} className="min-h-14 rounded-md bg-poster px-5 font-display text-lg font-bold text-cream hover:bg-[#b8320f] disabled:opacity-50">
        Lock it in
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSubmit('')}
        className="min-h-14 rounded-md border-2 border-cream px-4 font-bold text-cream hover:bg-cream hover:text-ink disabled:opacity-50"
      >
        I don't know
      </button>
    </form>
  )
}