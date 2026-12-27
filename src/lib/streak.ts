/* Day streak: every day the game is opened on this device is kept (never deleted).
   The streak is the run of days in a row up to today. */
import { todayKey } from './quiz'
import { lapLog } from './scores'

const KEY = 'apex:days'

function readDays(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string') : []
  } catch {
    return []
  }
}

/** marks today as played; call once when the game opens */
export function markToday() {
  try {
    const first = localStorage.getItem(KEY) === null
    // the first time: start from every day a lap was raced, so returning players keep their streak
    const days = first ? [...new Set(lapLog().map((l) => new Date(l.at).toLocaleDateString('en-CA')))] : readDays()
    const today = todayKey()
    if (!first && days.includes(today)) return
    localStorage.setItem(KEY, JSON.stringify(days.includes(today) ? days : [...days, today]))
  } catch {
    /* storage full or blocked: the streak just doesn't grow today */
  }
}

/** the next or previous YYYY-MM-DD day (noon avoids daylight-saving edges) */
const shift = (d: string, by: number) => {
  const t = new Date(`${d}T12:00:00`)
  t.setDate(t.getDate() + by)
  return t.toLocaleDateString('en-CA')
}

export type Streak = { current: number; best: number; total: number }

export function streak(): Streak {
  const days = new Set(readDays())
  let current = 0
  for (let d = todayKey(); days.has(d); d = shift(d, -1)) current++
  // the longest run anywhere in the history, counted from the first day of each run
  let best = 0
  for (const d of days) {
    if (days.has(shift(d, -1))) continue
    let run = 0
    for (let x = d; days.has(x); x = shift(x, 1)) run++
    best = Math.max(best, run)
  }
  return { current, best, total: days.size }
}
