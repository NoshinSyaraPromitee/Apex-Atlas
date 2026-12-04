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
  const all = [...bestLaps(board), lap].sort((a, b) => a.lapMs - b.lapMs || a.at - b.at).slice(0, KEEP)
  try {
    localStorage.setItem(storageKey(board), JSON.stringify(all))
  } catch {
    /* storage full or blocked: the board still shows for this lap */
  }
  return all
}