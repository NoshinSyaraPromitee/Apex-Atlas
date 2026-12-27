/* An unfinished solo lap, kept on this device so the player can pick it up again:
   the questions, the sectors answered and the lap time so far. One at a time. */
import type { Question } from './quiz'

export type SavedSector = { ok: boolean; ms: number; picked: string; note?: string }
export type SavedRun = {
  path: string // the page the lap belongs to, e.g. /play/flags
  label: string // "Flag sprint | Medium"
  boardKey: string // where the finished lap is ranked on this device
  penaltyMs: number
  seed: string // picks the same circuit again
  questions: Question[]
  sectors: SavedSector[]
  lapMs: number
  savedAt: number
}

const KEY = 'apex:run'
const KEEP_MS = 7 * 86_400_000 // a lap left for more than a week isn't offered again

export function loadRun(path?: string): SavedRun | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedRun | null
    if (!r || !Array.isArray(r.questions) || !Array.isArray(r.sectors) || r.sectors.length >= r.questions.length) return null
    if (Date.now() - r.savedAt > KEEP_MS) return null
    return !path || r.path === path ? r : null
  } catch {
    return null
  }
}
export function saveRun(r: SavedRun) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    /* storage full or blocked: the lap just can't be resumed */
  }
}
export function clearRun() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* storage blocked */
  }
}
