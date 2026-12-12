/* All flags and All capitals: every flag (or every capital) on one page, named by typing,
   locked when right, marked when the player submits. */
import { COUNTRIES, type Country } from './data'
import { hashSeed, rng, shuffle } from './quiz'

export type FlagFilter = 'countries' | 'territories'
export type WallKind = 'flags' | 'capitals'

/** the names a typed answer may use: the country's names for flags, its capitals for capitals */
export const acceptedFor = (kind: WallKind, c: Country) => (kind === 'flags' ? [c.name, ...(c.alt ?? [])] : (c.capitals ?? [c.capital]).filter(Boolean))

/** countries only (independent states), or with territories too; for capitals, only places that have one */
export const wallFor = (kind: WallKind, f: FlagFilter): Country[] =>
  COUNTRIES.filter((c) => (f === 'territories' || c.independent) && acceptedFor(kind, c).length > 0)

const count = (kind: WallKind): Record<FlagFilter, number> => ({ countries: wallFor(kind, 'countries').length, territories: wallFor(kind, 'territories').length })
export const WALL_COUNT: Record<WallKind, Record<FlagFilter, number>> = { flags: count('flags'), capitals: count('capitals') }

/** the page in a fresh order for each attempt, so it can't be learned by position */
export const wallOrder = (kind: WallKind, f: FlagFilter, seed: string) =>
  shuffle(wallFor(kind, f), rng(hashSeed(`${seed}:${kind === 'flags' ? 'all-flags' : 'all-capitals'}:${f}`)))

/* ---------- remembered choices, the attempt in progress, and the best score ---------- */

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v === null ? fallback : (JSON.parse(v) as T)
  } catch {
    return fallback
  }
}
const write = (key: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* storage full or blocked */
  }
}

// flags keep the keys they've always used, so saved bests and attempts carry over
const base = (kind: WallKind) => (kind === 'flags' ? 'apex:allflags' : 'apex:allcapitals')

export const savedAll = (kind: WallKind) => read<boolean>(base(kind), false)
export const saveAll = (kind: WallKind, on: boolean) => write(base(kind), on)
export const savedFilter = (kind: WallKind): FlagFilter => (read<string>(`${base(kind)}:filter`, 'countries') === 'territories' ? 'territories' : 'countries')
export const saveFilter = (kind: WallKind, f: FlagFilter) => write(`${base(kind)}:filter`, f)

/** an unfinished attempt, kept while the player types, so leaving the page loses nothing */
export type Draft = { filter: FlagFilter; seed: string; answers: Record<string, string>; ms: number }
export const loadDraft = (kind: WallKind, f: FlagFilter): Draft | null => {
  const d = read<Draft | null>(`${base(kind)}:draft`, null)
  return d && d.filter === f && d.answers ? d : null
}
export const saveDraft = (kind: WallKind, d: Draft | null) => write(`${base(kind)}:draft`, d)

export type Best = { correct: number; ms: number; at: number }
export const loadBest = (kind: WallKind, f: FlagFilter) => read<Best | null>(`${base(kind)}:best:${f}`, null)
/** keeps the best result: most right, then the quicker time */
export function saveBest(kind: WallKind, f: FlagFilter, b: Best) {
  const old = loadBest(kind, f)
  if (!old || b.correct > old.correct || (b.correct === old.correct && b.ms < old.ms)) {
    write(`${base(kind)}:best:${f}`, b)
    return { best: b, isNew: true }
  }
  return { best: old, isNew: false }
}
