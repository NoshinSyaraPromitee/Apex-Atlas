/* Personal best laps, kept on this device. One board per race type and level
   (and, for Guess the car, per set of cars), so laps are only compared with like for like. */

export type BestLap = { lapMs: number; correct: number; at: number }

const KEEP = 10

const storageKey = (board: string) => `apex:best:${board}`

export function bestLaps(board: string): BestLap[] {
  try {
    const v = JSON.parse(localStorage.getItem(storageKey(board)) ?? '[]') as BestLap[]
    return Array.isArray(v) ? v.filter((l) => typeof l.lapMs === 'number' && typeof l.at === 'number') : []
  } catch {
    return []
  }
}

/** Adds a lap and returns the board with it, fastest first. The lap is found again by its time stamp. */
export function saveLap(board: string, lap: BestLap): BestLap[] {
  const parts = board.split(':')
  logLap({ at: lap.at, mode: parts[0], level: parts[parts.length - 1], lapMs: lap.lapMs, correct: lap.correct })
  const all = [...bestLaps(board), lap].sort((a, b) => a.lapMs - b.lapMs || a.at - b.at).slice(0, KEEP)
  try {
    localStorage.setItem(storageKey(board), JSON.stringify(all))
  } catch {
    /* storage full or blocked: the board still shows for this lap */
  }
  return all
}

/* Every lap raced on this device (practice, Daily Grand Prix and room races), for the
   leaderboard's day-by-day graph. Nothing is ever deleted. */
export type LoggedLap = { at: number; mode: string; level?: string; lapMs: number; correct: number; room?: boolean }
const LOG_KEY = 'apex:log'

export function lapLog(): LoggedLap[] {
  try {
    const raw = localStorage.getItem(LOG_KEY)
    if (raw) {
      const v = JSON.parse(raw) as LoggedLap[]
      return Array.isArray(v) ? v.filter((l) => typeof l.at === 'number' && typeof l.correct === 'number') : []
    }
  } catch {
    return []
  }
  // first visit since the log was added: start it from the laps this device already kept
  const old: LoggedLap[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? ''
      if (key.startsWith('apex:best:')) {
        const parts = key.slice('apex:best:'.length).split(':')
        for (const l of bestLaps(key.slice('apex:best:'.length))) old.push({ at: l.at, mode: parts[0], level: parts[parts.length - 1], lapMs: l.lapMs, correct: l.correct })
      } else if (/^apex:daily:\d{4}-\d{2}-\d{2}$/.test(key)) {
        const r = JSON.parse(localStorage.getItem(key) ?? 'null') as { lapMs: number; correct: number } | null
        if (r) old.push({ at: new Date(`${key.slice(11)}T12:00:00`).getTime(), mode: 'daily', lapMs: r.lapMs, correct: r.correct })
      }
    }
    old.sort((a, b) => a.at - b.at)
    localStorage.setItem(LOG_KEY, JSON.stringify(old))
  } catch {
    /* ignore */
  }
  return old
}

export function logLap(lap: LoggedLap) {
  try {
    const all = [...lapLog().filter((l) => !(l.at === lap.at && l.mode === lap.mode)), lap]
    localStorage.setItem(LOG_KEY, JSON.stringify(all))
  } catch {
    /* storage full or blocked */
  }
}