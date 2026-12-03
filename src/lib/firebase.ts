import { initializeApp, type FirebaseApp } from 'firebase/app'
import type { Level } from './quiz'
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

let db: Database | null = null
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
    db = getDatabase(app)
  }
  return db
}

function stored(key: string, make: () => string) {
  try {
    let v = localStorage.getItem(key)
    if (!v) {
      v = make()
      localStorage.setItem(key, v)
    }
    return v
  } catch {
    return make()
  }
}
export const myId = stored('apex:id', () => Math.random().toString(36).slice(2, 12))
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

export type RoomMode = 'flags' | 'capitals' | 'pin' | 'daily'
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
  seed: string
  status: 'lobby' | 'racing'
  createdAt: number
  players?: Record<string, Player>
}

const CODE_CHARS = 'ACDEFGHJKMNPQRTUVWXY34679'
const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')
const newSeed = () => Math.random().toString(36).slice(2, 10)

export async function createRoom(name: string, mode: RoomMode, level: Level) {
  const d = database()
  let code = newCode()
  for (let i = 0; i < 5 && (await get(ref(d, `rooms/${code}`))).exists(); i++) code = newCode()
  await set(ref(d, `rooms/${code}`), { host: myId, mode, level, seed: newSeed(), status: 'lobby', createdAt: serverTimestamp() })
  await joinRoom(code, name)
  return code
}

export async function joinRoom(code: string, name: string) {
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
  onDisconnect(ref(d, `rooms/${code}/players/${myId}`)).remove()
}

export function watchRoom(code: string, cb: (room: Room | null) => void) {
  return onValue(ref(database(), `rooms/${code}`), (s) => cb(s.exists() ? (s.val() as Room) : null))
}

export const startRace = (code: string) => update(ref(database(), `rooms/${code}`), { status: 'racing' })

export const reportProgress = (code: string, p: Pick<Player, 'answered' | 'correct' | 'lapMs' | 'done'>) =>
  update(ref(database(), `rooms/${code}/players/${myId}`), p)

export async function rematch(code: string, room: Room, mode: RoomMode) {
  const updates: Record<string, unknown> = { status: 'lobby', seed: newSeed(), mode }
  for (const id of Object.keys(room.players ?? {})) {
    updates[`players/${id}/answered`] = 0
    updates[`players/${id}/correct`] = 0
    updates[`players/${id}/lapMs`] = 0
    updates[`players/${id}/done`] = false
  }
  await update(ref(database(), `rooms/${code}`), updates)
}

export const setRoomMode = (code: string, mode: RoomMode) => update(ref(database(), `rooms/${code}`), { mode })
export const setRoomLevel = (code: string, level: Level) => update(ref(database(), `rooms/${code}`), { level })

export async function leaveRoom(code: string, room: Room) {
  const d = database()
  const me = ref(d, `rooms/${code}/players/${myId}`)
  await onDisconnect(me).cancel()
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

export type DailyEntry = { name: string; lapMs: number; correct: number }
export const submitDaily = (day: string, e: DailyEntry) => set(ref(database(), `daily/${day}/${myId}`), e)
export async function topDaily(day: string) {
  const s = await get(query(ref(database(), `daily/${day}`), orderByChild('lapMs'), limitToFirst(10)))
  const out: (DailyEntry & { id: string })[] = []
  s.forEach((c) => {
    out.push({ id: c.key!, ...(c.val() as DailyEntry) })
  })
  return out
}