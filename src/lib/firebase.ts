import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import type { Level } from './quiz'
import type { CarSet } from './cars'
import { logLap } from './scores'
import {
  getDatabase,
  ref,
  get,
  remove,
  set,
  update,
  onValue,
  onDisconnect,
  serverTimestamp,
  query,
  orderByChild,
  limitToFirst,
  type Database,
} from 'firebase/database'

const env = import.meta.env
export const online = Boolean(env.VITE_FIREBASE_DATABASE_URL)

/* App Check (reCAPTCHA Enterprise / Fraud Defense): proves database requests come from this game
   on apex-atlas-game.vercel.app, not from a script. The site key is public by design. */
const APP_CHECK_SITE_KEY = '6Lf9bkUuAAAAAFAMiBzBgOngeSjvYsoaeQX8b--q'

let db: Database | null = null
let auth: Auth | null = null
function database() {
  if (!online) throw new Error('Multiplayer is off. Add your Firebase keys to .env and restart the dev server.')
  if (!db) {
    const app: FirebaseApp = initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      databaseURL: env.VITE_FIREBASE_DATABASE_URL,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    })
    // on `npm run dev` (localhost) use a debug token instead: it is printed in the browser console
    // and has to be added in Firebase > App Check > Apps > Manage debug tokens before enforcing
    if (env.DEV) (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true })
    db = getDatabase(app)
    auth = getAuth(app)
  }
  return db
}

/* ---------- identity: a silent anonymous Firebase sign-in, no account needed ----------
   The database rules only trust this signed-in id, so nobody can pretend to be another player. */
export let myId = ''
let signingIn: Promise<string> | null = null
export function ready(): Promise<string> {
  database()
  signingIn ??= signInAnonymously(auth!)
    .then((cred) => {
      myId = cred.user.uid
      return myId
    })
    .catch((e) => {
      signingIn = null
      const code = (e as { code?: string }).code ?? ''
      throw new Error(
        code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation'
          ? 'Anonymous sign-in is turned off. In Firebase, open Authentication, then Sign-in method, and enable Anonymous.'
          : 'Could not connect to the race server. Check your internet connection and try again.',
      )
    })
  return signingIn
}

export const getName = () => {
  try {
    return localStorage.getItem('apex:name') ?? ''
  } catch {
    return ''
  }
}
export const saveName = (n: string) => {
  try {
    localStorage.setItem('apex:name', n)
  } catch {
    /* ignore */
  }
}

export const CAR_COLORS = ['#D2421C', '#3F6E86', '#F2A23A', '#7C8F55', '#8E5BA8', '#E4729E', '#2A1D17', '#9A3A0C']

export type RoomMode = 'flags' | 'capitals' | 'pin' | 'cars' | 'daily'
export type Player = {
  name: string
  color: string
  answered: number
  correct: number
  lapMs: number
  done: boolean
  joinedAt: number
}
export type Room = {
  host: string
  mode: RoomMode
  level?: Level
  /** Guess the car rooms: road cars, F1 cars or both */
  carSet?: CarSet
  seed: string
  status: 'lobby' | 'racing'
  createdAt: number
  players?: Record<string, Player>
}

const CODE_CHARS = 'ACDEFGHJKMNPQRTUVWXY34679'
const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')
const newSeed = () => Math.random().toString(36).slice(2, 10)

export async function createRoom(name: string, mode: RoomMode, level: Level, carSet: CarSet = 'mix') {
  await ready()
  const d = database()
  let code = newCode()
  for (let i = 0; i < 5 && (await get(ref(d, `rooms/${code}`))).exists(); i++) code = newCode()
  await set(ref(d, `rooms/${code}`), { host: myId, mode, level, carSet, seed: newSeed(), status: 'lobby', createdAt: serverTimestamp() })
  await joinRoom(code, name)
  return code
}

export async function joinRoom(code: string, name: string) {
  await ready()
  const d = database()
  const snap = await get(ref(d, `rooms/${code}`))
  if (!snap.exists()) throw new Error(`No room with code ${code}. Check the code with the host.`)
  const room = snap.val() as Room
  const players = room.players ?? {}
  if (!players[myId]) {
    if (room.status !== 'lobby') throw new Error('That race has already started. Ask the host for a rematch.')
    if (Object.keys(players).length >= CAR_COLORS.length) throw new Error('This grid is full (8 cars).')
    const used = new Set(Object.values(players).map((p) => p.color))
    const color = CAR_COLORS.find((c) => !used.has(c)) ?? CAR_COLORS[0]
    const me: Player = { name, color, answered: 0, correct: 0, lapMs: 0, done: false, joinedAt: Date.now() }
    await set(ref(d, `rooms/${code}/players/${myId}`), me)
  }
  // a fresh clean-up for this tab; syncPresence() upgrades it to "remove the whole room" when I am alone
  armed = ''
  await onDisconnect(ref(d, `rooms/${code}/players/${myId}`)).remove()
}

/** Live room updates. Waits for sign-in first; returns a function that stops listening. */
export function watchRoom(code: string, cb: (room: Room | null) => void, onError: (message: string) => void) {
  let stop = () => {}
  let cancelled = false
  ready()
    .then(() => {
      if (cancelled) return
      stop = onValue(
        ref(database(), `rooms/${code}`),
        (s) => cb(s.exists() ? (s.val() as Room) : null),
        () => onError('The race server refused this room. Check the database rules in Firebase.'),
      )
    })
    .catch((e: Error) => onError(e.message))
  return () => {
    cancelled = true
    stop()
  }
}

/** Automatic clean-up for when a tab closes or the connection drops, kept in step with the room:
    - while other drivers are in the room, only my car is removed;
    - when I am the last driver left, the whole room is removed, so no empty rooms stay behind.
    It also hands the host role to the longest-waiting driver if the host vanished without leaving. */
let armed = ''
export async function syncPresence(code: string, room: Room) {
  await ready()
  const d = database()
  const players = room.players ?? {}
  if (!players[myId]) return
  // hand over the host role first: the database rules only let the host remove the whole room
  if (!players[room.host]) {
    const next = Object.entries(players).sort((a, b) => a[1].joinedAt - b[1].joinedAt)[0][0]
    if (next !== myId) return
    await update(ref(d, `rooms/${code}`), { host: myId })
  }
  const alone = Object.keys(players).length === 1
  const key = `${code}:${alone}`
  if (armed !== key) {
    armed = key
    const roomRef = ref(d, `rooms/${code}`)
    await onDisconnect(roomRef).cancel() // clears the room's and my own pending clean-up
    if (alone) await onDisconnect(roomRef).remove()
    else await onDisconnect(ref(d, `rooms/${code}/players/${myId}`)).remove()
  }
}

export const startRace = async (code: string) => {
  await ready()
  await update(ref(database(), `rooms/${code}`), { status: 'racing' })
}

export const reportProgress = async (code: string, p: Pick<Player, 'answered' | 'correct' | 'lapMs' | 'done'>) => {
  await ready()
  await update(ref(database(), `rooms/${code}/players/${myId}`), p)
}

export async function rematch(code: string, room: Room, mode: RoomMode) {
  await ready()
  const updates: Record<string, unknown> = { status: 'lobby', seed: newSeed(), mode }
  for (const id of Object.keys(room.players ?? {})) {
    updates[`players/${id}/answered`] = 0
    updates[`players/${id}/correct`] = 0
    updates[`players/${id}/lapMs`] = 0
    updates[`players/${id}/done`] = false
  }
  await update(ref(database(), `rooms/${code}`), updates)
}

export const setRoomMode = async (code: string, mode: RoomMode) => {
  await ready()
  await update(ref(database(), `rooms/${code}`), { mode })
}
export const setRoomCarSet = async (code: string, carSet: CarSet) => {
  await ready()
  await update(ref(database(), `rooms/${code}`), { carSet })
}
export const setRoomLevel = async (code: string, level: Level) => {
  await ready()
  await update(ref(database(), `rooms/${code}`), { level })
}

/** Leave a room: my car is deleted straight away, the next driver becomes host,
    and the last one out deletes the whole room. */
export async function leaveRoom(code: string, room: Room) {
  await ready()
  const d = database()
  const me = ref(d, `rooms/${code}/players/${myId}`)
  await onDisconnect(ref(d, `rooms/${code}`)).cancel() // cleaning up now, not on disconnect
  armed = ''
  const others = Object.entries(room.players ?? {})
    .filter(([id]) => id !== myId)
    .sort((a, b) => a[1].joinedAt - b[1].joinedAt)
  if (others.length === 0) {
    await remove(ref(d, `rooms/${code}`))
    return
  }
  if (room.host === myId) await update(ref(d, `rooms/${code}`), { host: others[0][0] })
  await remove(me)
}

/* ---------- saved race results ----------
   Every finished room race is kept at races/<room code>-<seed>, apart from the room itself,
   so the classification stays after everyone has left and the room is gone. */
export type RaceDriver = { name: string; color: string; lapMs: number; correct: number; answered: number; done: boolean; dnf?: boolean }
export type RaceRecord = {
  code: string
  mode: RoomMode
  level?: Level
  carSet?: CarSet
  seed: string
  at: number
  drivers?: Record<string, RaceDriver>
}
export const raceIdOf = (code: string, seed: string) => `${code}-${seed}`

/** saves my line on the race's classification: a finished lap, or DNF if I left before the flag */
export async function saveRaceResult(code: string, room: Room, me: Player, dnf = false) {
  await ready()
  const id = raceIdOf(code, room.seed)
  const meta: Record<string, unknown> = { code, mode: room.mode, level: room.level ?? 'medium', seed: room.seed, at: serverTimestamp() }
  if (room.mode === 'cars') meta.carSet = room.carSet ?? 'mix'
  const driver: RaceDriver = { name: me.name, color: me.color, lapMs: me.lapMs, correct: me.correct, answered: me.answered, done: me.done && !dnf }
  if (dnf) driver.dnf = true
  await update(ref(database(), `races/${id}`), { ...meta, [`drivers/${myId}`]: driver })
  rememberRace(id)
  if (driver.done) logLap({ at: Date.now(), mode: room.mode, level: room.level ?? 'medium', lapMs: me.lapMs, correct: me.correct, room: true })
}

/** one saved race, read once (for the leaderboard) */
export async function getRace(id: string): Promise<RaceRecord | null> {
  await ready()
  const s = await get(ref(database(), `races/${id}`))
  return s.exists() ? (s.val() as RaceRecord) : null
}

export function watchRace(id: string, cb: (race: RaceRecord | null) => void, onError: (message: string) => void) {
  let stop = () => {}
  let cancelled = false
  ready()
    .then(() => {
      if (cancelled) return
      stop = onValue(
        ref(database(), `races/${id}`),
        (s) => cb(s.exists() ? (s.val() as RaceRecord) : null),
        () => onError('The race server refused this result. Check the database rules in Firebase.'),
      )
    })
    .catch((e: Error) => onError(e.message))
  return () => {
    cancelled = true
    stop()
  }
}

/** order of a classification: finishers by lap time, then cars still running, then retirements */
export function classify<T extends { lapMs: number; answered: number; done: boolean; dnf?: boolean }>(rows: [string, T][]) {
  const rank = (d: T) => (d.done ? 0 : d.dnf ? 2 : 1)
  return [...rows].sort(([, a], [, b]) => rank(a) - rank(b) || (a.done ? a.lapMs - b.lapMs : b.answered - a.answered || a.lapMs - b.lapMs))
}

/* the races this device took part in, newest first, for "Your recent races" */
const RACES_KEY = 'apex:races'
export function myRaces(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RACES_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function rememberRace(id: string) {
  try {
    localStorage.setItem(RACES_KEY, JSON.stringify([id, ...myRaces().filter((x) => x !== id)]))
  } catch {
    /* ignore */
  }
}

/* ---------- daily leaderboard ---------- */
export type DailyEntry = { name: string; lapMs: number; correct: number }
export const submitDaily = async (day: string, e: DailyEntry) => {
  await ready()
  await set(ref(database(), `daily/${day}/${myId}`), e)
}
// the last fetch of each day's board, shared: the Daily page fetches it early, while the player races
const boards = new Map<string, Promise<(DailyEntry & { id: string })[]>>()
/** today's top 10 by lap time; fresh skips the copy fetched earlier */
export function topDaily(day: string, fresh = false) {
  let p = boards.get(day)
  if (!p || fresh) {
    p = ready().then(async () => {
      const s = await get(query(ref(database(), `daily/${day}`), orderByChild('lapMs'), limitToFirst(10)))
      const out: (DailyEntry & { id: string })[] = []
      s.forEach((c) => {
        out.push({ id: c.key!, ...(c.val() as DailyEntry) })
      })
      return out
    })
    p.catch(() => boards.delete(day)) // a failed fetch is tried again next time
    boards.set(day, p)
  }
  return p
}