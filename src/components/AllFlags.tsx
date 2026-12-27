import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackLink, Button, Mark, linkButton } from './ui'
import type { Country } from '../lib/data'
import { formatLap } from '../lib/quiz'
import { answerMatches, norm } from '../lib/typed'
import { logLap } from '../lib/scores'
import { sfx } from '../lib/sound'
import { WALL_COUNT, acceptedFor, loadBest, loadDraft, saveBest, saveDraft, wallOrder, type Best, type FlagFilter, type WallKind } from '../lib/allflags'

const CLOUD_FLAGS = 'https://res.cloudinary.com/nwq5sdgj/image/upload/apex-atlas/flags/'
const ghost = linkButton.ghost
const newSeed = () => Math.random().toString(36).slice(2, 10)

const matchKind = (kind: WallKind) => (kind === 'flags' ? 'country' : 'capital')
/** right, allowing small typos */
const isRight = (kind: WallKind, c: Country, text: string) => answerMatches(text, acceptedFor(kind, c), matchKind(kind))
/** spelled exactly (ignoring capitals, accents and spaces): safe to lock mid-typing, unlike a typo match */
const isExact = (kind: WallKind, c: Country, text: string) => {
  const t = norm(text)
  return !!t && acceptedFor(kind, c).some((a) => norm(a) === t)
}
/** the name a locked box shows: the country's full name, or the capital the player meant (South Africa has three) */
const shownName = (kind: WallKind, c: Country, text: string) => {
  if (kind === 'flags') return c.name
  const all = acceptedFor(kind, c)
  const t = norm(text)
  return all.find((a) => norm(a) === t) ?? all.find((a) => answerMatches(text, [a], 'capital')) ?? all[0]
}
const answerText = (kind: WallKind, c: Country) => (kind === 'flags' ? c.name : acceptedFor(kind, c).join(' or '))

type Marked = { correct: number; ms: number; best: Best; isNew: boolean }

/** Every flag (or every country, for capitals) on one page with an empty box under each. The player types as many
    as they can, then submits. A right answer locks its box as soon as it's typed; on submit the rest are marked
    and the missed answers shown. Typing is kept on this device as it happens, so leaving the page loses nothing. */
export default function AllFlags({ kind = 'flags', filter, onBack }: { kind?: WallKind; filter: FlagFilter; onBack: () => void }) {
  const [draft] = useState(() => loadDraft(kind, filter))
  const [seed, setSeed] = useState(() => draft?.seed ?? newSeed())
  const [answers, setAnswers] = useState<Record<string, string>>(() => draft?.answers ?? {})
  const [marked, setMarked] = useState<Marked | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [show, setShow] = useState<'all' | 'missed'>('all')
  const items = useMemo(() => wallOrder(kind, filter, seed), [kind, filter, seed])
  const total = WALL_COUNT[kind][filter]

  // open at the top of the page, not wherever the level page was scrolled to
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // the clock: time spent on this page for this attempt, carried over when the player comes back
  const started = useRef(performance.now() - (draft?.ms ?? 0))
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    if (marked) return
    const t = setInterval(() => setNow(performance.now()), 250)
    return () => clearInterval(t)
  }, [marked])
  const ms = marked ? marked.ms : Math.max(0, now - started.current)

  // keep the attempt on the device while typing (and when the tab is hidden or the page is left)
  const latest = useRef({ seed, answers })
  latest.current = { seed, answers }
  const keep = useCallback(() => {
    if (!marked) saveDraft(kind, { filter, seed: latest.current.seed, answers: latest.current.answers, ms: performance.now() - started.current })
  }, [kind, filter, marked])
  useEffect(() => {
    const t = setTimeout(keep, 400)
    return () => clearTimeout(t)
  }, [answers, keep])
  useEffect(() => {
    document.addEventListener('visibilitychange', keep)
    return () => {
      document.removeEventListener('visibilitychange', keep)
      keep()
    }
  }, [keep])

  const setAnswer = useCallback((cca2: string, v: string) => setAnswers((a) => ({ ...a, [cca2]: v })), [])
  const filled = items.filter((c) => (answers[c.cca2] ?? '').trim()).length
  const named = useMemo(() => items.filter((c) => isExact(kind, c, answers[c.cca2] ?? '')).length, [kind, items, answers])
  const blanks = total - filled

  const submit = () => {
    setConfirm(false)
    const took = Math.round(performance.now() - started.current)
    const correct = items.filter((c) => isRight(kind, c, answers[c.cca2] ?? '')).length
    const { best, isNew } = saveBest(kind, filter, { correct, ms: took, at: Date.now() })
    logLap({ at: Date.now(), mode: kind, level: `all-${filter}`, lapMs: took, correct })
    saveDraft(kind, null)
    correct >= total / 2 ? sfx.correct() : sfx.wrong()
    setMarked({ correct, ms: took, best, isNew })
    setShow('all')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const again = () => {
    saveDraft(kind, null)
    setSeed(newSeed())
    setAnswers({})
    setMarked(null)
    started.current = performance.now()
    setNow(performance.now())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Enter, or a right answer, moves to the next box that's still open
  const grid = useRef<HTMLOListElement>(null)
  const next = useCallback((i: number) => {
    const boxes = [...(grid.current?.querySelectorAll<HTMLInputElement>('input') ?? [])]
    boxes.slice(i + 1).find((b) => !b.readOnly)?.focus()
  }, [])

  const best = marked?.best ?? loadBest(kind, filter)
  const number = useMemo(() => new Map(items.map((c, i) => [c.cca2, i + 1])), [items])
  const shown = marked && show === 'missed' ? items.filter((c) => !isRight(kind, c, answers[c.cca2] ?? '')) : items
  const noun = kind === 'flags' ? 'flags' : 'capitals'
  const title = filter === 'territories' ? `All ${total} ${noun}, with territories` : kind === 'flags' ? `All ${total} country flags` : `All ${total} capitals`

  return (
    <main className="mx-auto max-w-6xl p-4 pb-32 sm:p-8 sm:pb-32">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <BackLink />
        <button onClick={onBack} className="min-h-10 text-dust underline underline-offset-4 hover:text-chalk">
          Back to the levels
        </button>
      </div>
      <h1 className="display mt-3 text-5xl sm:text-6xl">{title}</h1>

      {marked ? (
        <section aria-live="polite" className="poster poster-sky mt-6 overflow-hidden text-cream">
          <div className="chequer h-4" aria-hidden />
          <div className="flex flex-wrap items-end gap-x-10 gap-y-3 px-5 py-5 sm:px-7">
            <div>
              <p className="text-lg font-bold">You named</p>
              <p className="timing text-6xl leading-none sm:text-7xl">
                {marked.correct}
                <span className="text-3xl sm:text-4xl"> of {total}</span>
              </p>
            </div>
            <div>
              <p className="text-lg font-bold">Time</p>
              <p className="timing text-4xl leading-none">{formatLap(marked.ms)}</p>
            </div>
            <p className="text-lg font-bold">
              {marked.isNew ? 'New personal best.' : `Your best: ${marked.best.correct} of ${total} in ${formatLap(marked.best.ms)}.`}
            </p>
          </div>
        </section>
      ) : (
        best && (
          <p className="mt-2 text-lg text-dust">
            Your best: {best.correct} of {total}.
          </p>
        )
      )}

      {marked && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Show" className="inline-flex border-2 border-ink">
            {(['all', 'missed'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setShow(v)}
                aria-pressed={show === v}
                className={`min-h-11 px-4 font-bold ${show === v ? 'bg-ink text-cream' : 'hover:bg-sun/40'}`}
              >
                {v === 'all' ? (kind === 'flags' ? 'All flags' : 'All capitals') : `Missed (${total - marked.correct})`}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <Button onClick={again}>Try again</Button>
        </div>
      )}

      <ol ref={grid} className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {shown.map((c, i) => (
          <Card key={c.cca2} kind={kind} country={c} i={i} n={number.get(c.cca2) ?? i + 1} total={total} value={answers[c.cca2] ?? ''} onChange={setAnswer} onEnter={next} marked={!!marked} />
        ))}
      </ol>

      {/* the submit bar stays at the bottom of the screen while scrolling */}
      {!marked && (
        <div className="fixed inset-x-0 bottom-0 z-[900] border-t-2 border-ink bg-asphalt/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-8">
            <p className="font-bold" aria-live="polite">
              {named} of {total} right
            </p>
            {filled > named && <p className="text-dust">{filled - named} to fix</p>}
            <p className="timing text-2xl" aria-label="Time">{formatLap(ms)}</p>
            <div className="flex-1" />
            {confirm ? (
              <div role="alertdialog" aria-label="Submit with empty boxes" className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{blanks} {blanks === 1 ? 'box is' : 'boxes are'} empty. Submit anyway?</span>
                <Button onClick={submit}>Submit</Button>
                <button onClick={() => setConfirm(false)} className={ghost}>Keep going</button>
              </div>
            ) : (
              <Button onClick={() => (blanks > 0 ? setConfirm(true) : submit())}>Submit</Button>
            )}
          </div>
        </div>
      )}
    </main>
  )
}

const Card = memo(function Card({
  kind,
  country: c,
  i,
  n,
  total,
  value,
  onChange,
  onEnter,
  marked,
}: {
  kind: WallKind
  country: Country
  i: number
  n: number
  total: number
  value: string
  onChange: (cca2: string, v: string) => void
  onEnter: (i: number) => void
  marked: boolean
}) {
  const code = c.cca2.toLowerCase()
  const capitals = kind === 'capitals'
  // a right answer locks: the box shows the full name and can't be changed.
  // An exact answer locks as it's typed; one with a typo locks on Enter or on leaving the box,
  // so a half-typed answer never locks early and spills the last letters into the next box.
  const locked = !marked && isExact(kind, c, value)
  const ok = marked && isRight(kind, c, value)
  const lock = () => {
    if (locked || !isRight(kind, c, value)) return
    onChange(c.cca2, shownName(kind, c, value))
    sfx.correct()
  }
  const ring = locked || ok ? 'border-grass bg-grass/20' : !marked ? 'border-line bg-tarmac focus:border-marshal' : 'border-poster bg-poster/15'
  const answer = answerText(kind, c)
  return (
    <li className="flex min-w-0 flex-col">
      <div className="relative">
        <img
          src={`/flags/${code}.svg`}
          onError={(e) => {
            const img = e.currentTarget
            if (!img.dataset.cloud) {
              img.dataset.cloud = '1'
              img.src = `${CLOUD_FLAGS}${code}.svg`
            }
          }}
          alt={capitals ? '' : marked ? `Flag of ${c.name}` : `Flag ${n}`}
          loading="lazy"
          decoding="async"
          width={160}
          height={120}
          className="block aspect-[4/3] w-full bg-cream object-cover shadow-[0_0_0_2px_#2A1D17]"
        />
        {!c.independent && <span className="absolute left-1.5 top-1.5 rounded-full bg-cream px-2 text-xs font-bold text-sea shadow-[0_0_0_1px_#2A1D17]">{c.tag ?? 'Territory'}</span>}
      </div>
      {capitals && <p className="mt-2 font-bold leading-tight">{c.name}</p>}
      <input
        value={value}
        onChange={(e) => {
          const v = e.target.value
          if (isExact(kind, c, v)) {
            onChange(c.cca2, shownName(kind, c, v))
            sfx.correct()
            onEnter(i)
          } else onChange(c.cca2, v)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (!marked) lock()
            onEnter(i)
          }
        }}
        onBlur={() => {
          if (!marked) lock()
        }}
        readOnly={marked || locked}
        tabIndex={locked ? -1 : undefined}
        aria-label={
          capitals
            ? locked
              ? `Capital of ${c.name}: ${value}, right`
              : `Capital of ${c.name}, ${n} of ${total}`
            : locked
              ? `Flag ${n} of ${total}: ${c.name}, right`
              : `Name for flag ${n} of ${total}`
        }
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="next"
        className={`${capitals ? 'mt-1' : 'mt-2'} min-h-11 w-full min-w-0 border-2 px-2.5 text-base text-chalk outline-none ${ring}`}
      />
      {locked && <p className="mt-1 text-sm font-bold text-grass"><Mark ok className="mr-1 size-4" />Right</p>}
      {marked && (
        <p className={`mt-1 text-sm font-bold ${ok ? 'text-grass' : 'text-poster'}`}>
          {ok ? `Right: ${capitals ? value : c.name}` : value.trim() ? `It's ${answer}` : `Missed: ${answer}`}
        </p>
      )}
    </li>
  )
})
