/* All flags: every flag on one page, named by typing, marked when the player submits. */
import { COUNTRIES, type Country } from './data'
import { hashSeed, rng, shuffle } from './quiz'

export type FlagFilter = 'countries' | 'territories'

/** countries only (independent states), or with territories too */
export const flagsFor = (f: FlagFilter): Country[] => COUNTRIES.filter((c) => f === 'territories' || c.independent)
export const FLAG_COUNT: Record<FlagFilter, number> = { countries: flagsFor('countries').length, territories: flagsFor('territories').length }

/** the flags in a fresh order for each attempt, so the page can't be learned by position */
export const flagOrder = (f: FlagFilter, seed: string) => shuffle(flagsFor(f), rng(hashSeed(`${seed}:all-flags:${f}`)))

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

export const savedAllFlags = () => read<boolean>('apex:allflags', false)
export const saveAllFlags = (on: boolean) => write('apex:allflags', on)
export const savedFilter = (): FlagFilter => (read<string>('apex:allflags:filter', 'countries') === 'territories' ? 'territories' : 'countries')
export const saveFilter = (f: FlagFilter) => write('apex:allflags:filter', f)

/** an unfinished attempt, kept while the player types, so leaving the page loses nothing */
export type Draft = { filter: FlagFilter; seed: string; answers: Record<string, string>; ms: number }
export const loadDraft = (f: FlagFilter): Draft | null => {
  const d = read<Draft | null>('apex:allflags:draft', null)
  return d && d.filter === f && d.answers ? d : null
}
export const saveDraft = (d: Draft | null) => write('apex:allflags:draft', d)

export type Best = { correct: number; ms: number; at: number }
export const loadBest = (f: FlagFilter) => read<Best | null>(`apex:allflags:best:${f}`, null)
/** keeps the best result: most flags right, then the quicker time */
export function saveBest(f: FlagFilter, b: Best) {
  const old = loadBest(f)
  if (!old || b.correct > old.correct || (b.correct === old.correct && b.ms < old.ms)) {
    write(`apex:allflags:best:${f}`, b)
    return { best: b, isNew: true }
  }
  return { best: old, isNew: false }
}