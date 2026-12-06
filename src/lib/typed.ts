/* Checking typed answers on Hard: forgiving about accents, capitals, punctuation and small typos,
   but never about a different real place ("Austria" is not a typo of "Australia"). */
import { COUNTRIES, FLAG_ONLY } from './data'
import { typedMatches } from './cars'
import type { Question } from './quiz'

/** lower case, no accents, no punctuation or spaces, "St" and "Saint" the same, no leading "the" */
export function norm(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bst\b/g, 'saint')
    .replace(/^the /, '')
    .replace(/ /g, '')
}

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

/** how many typos a name of this length may have */
const allowed = (n: number) => (n >= 9 ? 2 : n >= 5 ? 1 : 0)

let countryNames: string[] | null = null
let capitalNames: string[] | null = null
const rivals = (kind: 'country' | 'capital') => {
  countryNames ??= [...new Set([...COUNTRIES, ...FLAG_ONLY].flatMap((c) => [c.name, ...(c.alt ?? [])]).map(norm))]
  capitalNames ??= [...new Set(COUNTRIES.flatMap((c) => c.capitals ?? [c.capital]).filter(Boolean).map(norm))]
  return kind === 'country' ? countryNames : capitalNames
}

/** true when the typed text names one of the accepted answers */
export function answerMatches(text: string, accepted: string[], kind: 'country' | 'capital') {
  const t = norm(text)
  if (!t) return false
  const ok = [...new Set(accepted.map(norm).filter(Boolean))]
  if (ok.includes(t)) return true
  const others = rivals(kind).filter((r) => !ok.includes(r))
  if (others.includes(t)) return false // a different real place, spelled right
  const best = Math.min(...ok.map((a) => (distance(t, a) <= allowed(a.length) ? distance(t, a) : Infinity)))
  if (!Number.isFinite(best)) return false
  // a typo that is closer to another real place doesn't count
  return !others.some((r) => Math.abs(r.length - t.length) < best && distance(t, r) < best)
}

/** checks a typed answer for any Hard question: cars, flags and capitals */
export function checkTyped(q: Question, text: string) {
  if (q.car) return typedMatches(text, q.car)
  return answerMatches(text, q.accept ?? [q.answer], q.kind === 'capital' ? 'capital' : 'country')
}