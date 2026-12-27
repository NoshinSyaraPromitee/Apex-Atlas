import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { isMusicOn, isMuted, setMusicOn, setMuted } from '../lib/sound'
import ThemeToggle from './ThemeToggle'
import { loadCircuits, type Circuit } from '../lib/data'
import { MiniLights } from './LightsLoader'
import { streak, type Streak } from '../lib/streak'

/** A tick (or a cross) that draws itself in, for right and wrong answers */
export function Mark({ ok, className = 'size-5' }: { ok: boolean; className?: string }) {
  const still = useReducedMotion()
  const draw = { initial: still ? false : { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.32, ease: 'easeOut' as const } }
  return (
    <svg viewBox="0 0 24 24" className={`inline-block shrink-0 align-[-0.15em] ${className}`} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ok ? <motion.path d="M4 12.5l5 5L20 6.5" {...draw} /> : <motion.path d="M6 6l12 12M18 6L6 18" {...draw} />}
    </svg>
  )
}

const CLOUD_FLAGS = 'https://res.cloudinary.com/nwq5sdgj/image/upload/apex-atlas/flags/'

/** Flags load from the game's own site first: same connection as the page, and saved on the phone
    after the first time. If one ever fails to load, its Cloudinary copy is used instead. */
export function Flag({ cca2, className = '' }: { cca2: string; className?: string }) {
  const code = cca2.toLowerCase()
  return (
    <img
      src={`/flags/${code}.svg`}
      onError={(e) => {
        const img = e.currentTarget
        if (!img.dataset.cloud) {
          img.dataset.cloud = '1'
          img.src = `${CLOUD_FLAGS}${code}.svg`
        }
      }}
      alt="Flag"
      decoding="async"
      className={`block aspect-[4/3] w-full bg-cream object-cover shadow-[0_0_0_2px_#2A1D17] ${className}`}
    />
  )
}

/** Downloads flags ahead of time (while the start lights count down), so each one shows
    the instant its question comes up. Falls back to the Cloudinary copy the same way. */
export function preloadFlags(codes: string[]) {
  for (const cca2 of new Set(codes)) {
    const code = cca2.toLowerCase()
    const img = new Image()
    img.onerror = () => {
      new Image().src = `${CLOUD_FLAGS}${code}.svg`
    }
    img.src = `/flags/${code}.svg`
  }
}
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; tone?: 'go' | 'ghost' | 'ink' }
export function Button({ loading, tone = 'go', className = '', children, disabled, ...rest }: BtnProps) {
  const base =
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-display text-lg font-bold transition-[transform,background,box-shadow] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:hover:translate-y-0'
  const look =
    tone === 'go'
      ? 'bg-poster text-cream shadow-[3px_4px_0_#2A1D17] hover:-translate-y-0.5 hover:bg-[#b8320f] hover:shadow-[4px_6px_0_#2A1D17]'
      : tone === 'ink'
        ? 'bg-ink text-cream shadow-[3px_4px_0_#D2421C] hover:-translate-y-0.5 hover:bg-[#3a2a21] hover:shadow-[4px_6px_0_#D2421C]'
        : 'border-2 border-ink text-ink hover:bg-ink hover:text-cream'
  return (
    <button {...rest} disabled={disabled || loading} aria-busy={loading} className={`${base} ${look} ${className}`}>
      {loading ? <MiniLights /> : null}
      {children}
    </button>
  )
}

/** "Back to the paddock": the top-left way home on every page that needs one */
export function BackLink({ to = '/', label = 'Back to the paddock', className = '' }: { to?: string; label?: string; className?: string }) {
  return (
    <Link to={to} className={`ico-nudge inline-flex min-h-10 w-max items-center gap-2 text-dust underline-offset-4 hover:text-chalk hover:underline ${className}`}>
      <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
      {label}
    </Link>
  )
}

/** Shared class string so links can look like buttons */
export const linkButton = {
  go: 'inline-flex min-h-12 items-center justify-center rounded-full bg-poster px-6 font-display text-lg font-bold text-cream shadow-[3px_4px_0_#2A1D17] hover:-translate-y-0.5 hover:bg-[#b8320f] hover:shadow-[4px_6px_0_#2A1D17] disabled:hover:translate-y-0',
  ghost: 'inline-flex min-h-12 items-center justify-center rounded-full border-2 border-ink px-6 font-display text-lg font-bold text-ink hover:bg-ink hover:text-cream',
}

const roundBtn =
  'grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink text-ink hover:bg-ink hover:text-cream disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink'

export function TopBar({ title, right }: { title?: ReactNode; right?: ReactNode }) {
  const [muted, setM] = useState(isMuted())
  const [music, setMu] = useState(isMusicOn())
  const [days] = useState(streak)
  const [bumped, setBumped] = useState(false)
  return (
    <header className="sticky top-0 z-[1000] border-b-2 border-ink bg-asphalt/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6">
        <Link to="/" className="display shrink-0 text-2xl text-ink no-underline hover:text-poster sm:text-[28px]" aria-label="Apex Atlas home">
          Apex Atlas
        </Link>
        {title ? <div className="min-w-0 flex-1 truncate pl-1 text-sm font-medium text-dust sm:text-base">{title}</div> : <div className="flex-1" />}
        {right}
        <NavLink
          to="/leaderboard"
          aria-label={days.current ? `Leaderboard. ${streakText(days)}` : 'Leaderboard'}
          title={days.current ? streakText(days) : 'Leaderboard'}
          className={({ isActive }) => `ico-wiggle relative ${isActive ? roundBtn.replace('text-ink', 'bg-ink text-cream') : roundBtn}`}
        >
          {/* day streak: days in a row the game has been opened */}
          {days.current > 0 && (
            <span aria-hidden className="absolute -right-2 -top-2 inline-flex h-5 min-w-5 items-center gap-px rounded-full bg-poster px-1 text-xs font-black text-cream shadow-[0_0_0_2px_var(--color-asphalt)]">
              <svg viewBox="0 0 24 24" className="size-3" fill="currentColor">
                <path d="M12 2c1 3.5 5 5.5 5 11a5 5 0 01-10 0c0-2.4 1.2-4 2.4-5.2.2 1.7 1 2.8 2.1 3.3C11 8.6 11.3 5 12 2z" />
              </svg>
              {days.current}
            </span>
          )}
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" aria-hidden>
            <path d="M7 4h10v5a5 5 0 01-10 0z" />
            <path d="M7 6H4v1.5A3.5 3.5 0 007.5 11M17 6h3v1.5a3.5 3.5 0 01-3.5 3.5M12 14v3M8.5 20h7l-1-3h-5z" />
          </svg>
        </NavLink>
        <ThemeToggle />
        <button
          onClick={() => {
            setMusicOn(!music)
            setMu(!music)
            setBumped(true)
          }}
          disabled={muted}
          className={roundBtn}
          aria-label={music ? 'Turn music off' : 'Turn music on'}
          aria-pressed={music}
          title={muted ? 'Turn sound on first' : music ? 'Music on' : 'Music off'}
        >
          <svg key={String(music)} viewBox="0 0 24 24" className={`size-5 ${bumped ? 'ico-pop' : ''}`} fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
            <path d="M9 18V5l11-2v13" />
            <circle cx="6" cy="18" r="3" fill="currentColor" />
            <circle cx="17" cy="16" r="3" fill="currentColor" />
            {!music && <path d="M3 3l18 18" />}
          </svg>
        </button>
        <button
          onClick={() => {
            setMuted(!muted)
            setM(!muted)
          }}
          className={roundBtn}
          aria-label={muted ? 'Turn all sound on' : 'Turn all sound off'}
          aria-pressed={!muted}
          title={muted ? 'Sound off' : 'Sound on'}
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
          </svg>
        </button>
      </div>
    </header>
  )
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
/** "3-day streak. Best 5 days, 12 days played." */
export const streakText = (s: Streak) => `${s.current}-day streak. Best ${plural(s.best, 'day')}, ${plural(s.total, 'day')} played.`

export function useCircuits() {
  const [state, setState] = useState<{ circuits: Circuit[] | null; error: string | null }>({ circuits: null, error: null })
  useEffect(() => {
    let alive = true
    loadCircuits()
      .then((c) => alive && setState({ circuits: c, error: null }))
      .catch((e: Error) => alive && setState({ circuits: null, error: e.message }))
    return () => {
      alive = false
    }
  }, [])
  return state
}

export function ErrorFlag({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="sheet mx-auto my-16 max-w-md p-5">
      <div className="mb-3 h-3 w-16 bg-sun" aria-hidden />
      <p className="display text-3xl">Yellow flag</p>
      <p className="mt-2 text-ink">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}