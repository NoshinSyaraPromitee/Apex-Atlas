import { COUNTRIES, FLAG_ONLY, byCca2, type Country } from './data'
import { carPhoto, carPool, type CarInfo, type CarSet } from './cars'

export type DailyResult = { lapMs: number; correct: number; sectors: { ok: boolean; ms: number; picked: string; note?: string }[] }

export type Mode = 'flags' | 'capitals' | 'pin' | 'cars' | 'daily'
export type QKind = 'flag' | 'capital' | 'capital-reverse' | 'pin' | 'car'

export type Question = {
  kind: QKind
  /** for car questions: the maker's home country (its flag shows on the timing sheet) */
  country: Country
  choices: string[] // empty for pin and for typed answers
  answer: string
  car?: CarInfo
  /** Hard: type the answer instead of picking it */
  typed?: boolean
  /** typed answers: every spelling that counts as right (e.g. "UK" for United Kingdom) */
  accept?: string[]
  /** car photo, filled in before the race starts */
  photo?: { src: string; credit: string }
}

export const MODE_INFO: Record<Mode, { title: string; blurb: string }> = {
  flags: { title: 'Flag sprint', blurb: 'Name the country or territory from its flag.' },
  capitals: { title: 'Capital chicane', blurb: 'Match countries and capitals, both ways round.' },
  pin: { title: 'Pin the map', blurb: 'Tap the country on a blank world map.' },
  cars: { title: 'Guess the car', blurb: 'Name the car from its photo. On Hard you type the answer.' },
  daily: { title: 'Daily Grand Prix', blurb: 'Same ten questions for everyone today. One timed attempt.' },
}

export type Level = 'beginner' | 'medium' | 'hard'
export const LEVEL_ORDER: Level[] = ['beginner', 'medium', 'hard']
export const LEVELS: Record<Level, { title: string; blurb: string; penaltyMs: number; choices: number }> = {
  beginner: { title: 'Beginner', blurb: 'Big, well-known countries. 3 options. 3-second pit stops.', penaltyMs: 3000, choices: 3 },
  medium: { title: 'Medium', blurb: 'Every country and territory. 4 options from the same region. 5-second pit stops.', penaltyMs: 5000, choices: 4 },
  hard: { title: 'Hard', blurb: 'Type every answer, no options. Territories and small nations too. 8-second pit stops.', penaltyMs: 8000, choices: 4 },
}
export const isLevel = (v: unknown): v is Level => v === 'beginner' || v === 'medium' || v === 'hard'
export function savedLevel(): Level {
  try {
    const v = localStorage.getItem('apex:level')
    return isLevel(v) ? v : 'medium'
  } catch {
    return 'medium'
  }
}
export function saveLevel(l: Level) {
  try {
    localStorage.setItem('apex:level', l)
  } catch {
    /* ignore */
  }
}

export const QUESTIONS_PER_LAP = 10

/* ---------- seeded randomness so rooms and daily challenges match ---------- */
export function hashSeed(s: string) {
  let h = 1779033703 ^ s.length
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return h >>> 0
}
export function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffle<T>(arr: T[], r: () => number) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const todayKey = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time

// territories that fly their parent country's flag: no fair flag question exists for them
const BORROWED_FLAGS = new Set(['PM', 'MF', 'BL', 'GP', 'MQ', 'GF', 'RE', 'YT', 'WF', 'SJ', 'BV', 'UM', 'HM', 'BQ', 'SH'])
// near-identical flags that must never appear as options together
const LOOKALIKES: Record<string, string[]> = { TD: ['RO'], RO: ['TD'], MC: ['ID'], ID: ['MC'] }

const flagOk = (c: Country) => !BORROWED_FLAGS.has(c.cca2)
const big = (c: Country) => c.independent && c.area >= 100000

/* question pools per level */
const POOLS: Record<Level, Record<'flag' | 'capital' | 'pin', Country[]>> = {
  beginner: {
    flag: COUNTRIES.filter((c) => flagOk(c) && big(c)),
    capital: COUNTRIES.filter((c) => c.capital && big(c)),
    pin: COUNTRIES.filter((c) => c.independent && c.area >= 250000 && c.ccn3),
  },
  medium: {
    // countries and territories (Hong Kong, Greenland, Puerto Rico...)
    flag: COUNTRIES.filter(flagOk),
    capital: COUNTRIES.filter((c) => c.capital && c.independent),
    pin: COUNTRIES.filter((c) => c.independent && c.area > 20000 && c.ccn3),
  },
  hard: {
    // plus flags with no country of their own: England, Catalonia, the EU...
    flag: [...COUNTRIES.filter(flagOk), ...FLAG_ONLY],
    capital: COUNTRIES.filter((c) => c.capital),
    pin: COUNTRIES.filter((c) => c.independent && c.area > 3000 && c.ccn3),
  },
}

function distractors(target: Country, pool: Country[], pick: (c: Country) => string, r: () => number, level: Level) {
  const n = LEVELS[level].choices - 1
  const ok = (c: Country) => c !== target && !LOOKALIKES[target.cca2]?.includes(c.cca2)
  let order: Country[]
  if (level === 'beginner') {
    // options from other parts of the world are easier to tell apart
    order = [...shuffle(pool.filter((c) => ok(c) && c.region !== target.region), r), ...shuffle(pool.filter((c) => ok(c) && c.region === target.region), r)]
  } else if (level === 'hard') {
    order = [
      ...shuffle(pool.filter((c) => ok(c) && c.subregion === target.subregion), r),
      ...shuffle(pool.filter((c) => ok(c) && c.subregion !== target.subregion && c.region === target.region), r),
      ...shuffle(pool.filter((c) => ok(c) && c.region !== target.region), r),
    ]
  } else {
    order = [...shuffle(pool.filter((c) => ok(c) && c.region === target.region), r), ...shuffle(pool.filter((c) => ok(c) && c.region !== target.region), r)]
  }
  const out: string[] = []
  for (const c of order) {
    const v = pick(c)
    if (v && v !== pick(target) && !out.includes(v)) out.push(v)
    if (out.length === n) break
  }
  return out
}

function make(kind: QKind, country: Country, r: () => number, level: Level): Question {
  const pools = POOLS[level]
  if (kind === 'pin') return { kind, country, choices: [], answer: country.name }
  // Hard: no options to pick from, the player types the answer
  if (level === 'hard') {
    if (kind === 'capital')
      return { kind, country, choices: [], answer: country.capital, typed: true, accept: country.capitals?.length ? country.capitals : [country.capital] }
    return { kind, country, choices: [], answer: country.name, typed: true, accept: [country.name, ...(country.alt ?? [])] }
  }
  if (kind === 'flag') {
    const answer = country.name
    return { kind, country, answer, choices: shuffle([answer, ...distractors(country, pools.flag, (c) => c.name, r, level)], r) }
  }
  if (kind === 'capital') {
    const answer = country.capital
    return { kind, country, answer, choices: shuffle([answer, ...distractors(country, pools.capital, (c) => c.capital, r, level)], r) }
  }
  const answer = country.name
  return { kind, country, answer, choices: shuffle([answer, ...distractors(country, pools.capital, (c) => c.name, r, level)], r) }
}

/* ---------- Guess the car ---------- */
const CAR_SPARES = 5 // extra cars in case a photo will not load; the race uses the first ten that do

function carQuestion(car: CarInfo, pool: CarInfo[], r: () => number, level: Level): Question {
  const country = byCca2.get(car.cca2) ?? COUNTRIES[0]
  if (level === 'hard') return { kind: 'car', country, car, typed: true, choices: [], answer: car.name }
  // options come from the chosen set; on Medium, a mix lap puts F1 cars with F1 cars, so the photo has to be read properly
  const others = pool.filter((c) => c.id !== car.id)
  const order =
    level === 'beginner'
      ? shuffle(others, r)
      : [...shuffle(others.filter((c) => c.kind === car.kind), r), ...shuffle(others.filter((c) => c.kind !== car.kind), r)]
  const choices = shuffle([car.name, ...order.slice(0, LEVELS[level].choices - 1).map((c) => c.name)], r)
  return { kind: 'car', country, car, choices, answer: car.name }
}

export function buildLap(mode: Mode, seed: string, level: Level = 'medium', n = QUESTIONS_PER_LAP, carSet: CarSet = 'mix'): Question[] {
  const r = rng(hashSeed(seed + mode + level + (mode === 'cars' ? carSet : '')))
  const pools = POOLS[level]
  if (mode === 'cars') {
    const pool = carPool(carSet, level === 'beginner', n + CAR_SPARES)
    return shuffle(pool, r)
      .slice(0, n + CAR_SPARES)
      .map((c) => carQuestion(c, pool, r, level))
  }
  if (mode === 'flags') return shuffle(pools.flag, r).slice(0, n).map((c) => make('flag', c, r, level))
  if (mode === 'pin') return shuffle(pools.pin, r).slice(0, n).map((c) => make('pin', c, r, level))
  if (mode === 'capitals')
    return shuffle(pools.capital, r)
      .slice(0, n)
      .map((c, i) => make(i % 2 ? 'capital-reverse' : 'capital', c, r, level))
  // mixed lap: 4 flags, 3 capitals, 3 pins
  const kinds: QKind[] = ['flag', 'capital', 'pin', 'flag', 'capital-reverse', 'pin', 'flag', 'capital', 'flag', 'pin']
  const used = new Set<string>()
  return kinds.slice(0, n).map((k) => {
    const pool = k === 'pin' ? pools.pin : k === 'flag' ? pools.flag : pools.capital
    let c = pool[Math.floor(r() * pool.length)]
    while (used.has(c.cca2)) c = pool[Math.floor(r() * pool.length)]
    used.add(c.cca2)
    return make(k, c, r, level)
  })
}

/** Loads the photos for a Guess the car lap. Keeps the first ten cars whose photo loaded,
    in their original order, so the lap is ready to race with no waiting on images.
    Null if fewer than ten photos could be loaded (usually no internet). */
export async function prepareCarLap(candidates: Question[], n = QUESTIONS_PER_LAP): Promise<Question[] | null> {
  const photos = await Promise.all(candidates.map((q) => (q.car ? carPhoto(q.car) : Promise.resolve(null))))
  const ready: Question[] = []
  candidates.forEach((q, i) => {
    const photo = photos[i]
    if (photo && ready.length < n) ready.push({ ...q, photo })
  })
  return ready.length === n ? ready : null
}

export function pickCircuitIndex(seed: string, count: number) {
  return hashSeed('circuit' + seed) % count
}

export function formatLap(ms: number) {
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  const t = Math.floor(ms % 1000)
  return `${m}:${String(s).padStart(2, '0')}.${String(t).padStart(3, '0')}`
}

export function readDaily(day: string): DailyResult | null {
  try {
    const v = localStorage.getItem(`apex:daily:${day}`)
    return v ? (JSON.parse(v) as DailyResult) : null
  } catch {
    return null
  }
}
export function writeDaily(day: string, r: DailyResult) {
  try {
    localStorage.setItem(`apex:daily:${day}`, JSON.stringify(r))
  } catch {
    /* ignore */
  }
}