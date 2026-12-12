import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { report } from '../lib/monitor'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CircuitTrace, { type Car } from '../components/CircuitTrace'
import LevelPicker from '../components/LevelPicker'
import CarSetPicker, { carSetTitle } from '../components/CarSetPicker'
import CarWashLoader from '../components/CarWashLoader'
import RaceScreen from '../components/RaceScreen'
import { Button, ErrorFlag, TopBar, linkButton, useCircuits } from '../components/ui'
import {
  getName,
  joinRoom,
  leaveRoom,
  myId,
  online,
  classify,
  raceIdOf,
  rematch,
  reportProgress,
  saveName,
  saveRaceResult,
  setRoomCarSet,
  setRoomLevel,
  setRoomMode,
  startRace,
  syncPresence,
  watchRace,
  watchRoom,
  type Player,
  type RaceDriver,
  type RaceRecord,
  type Room as RoomT,
  type RoomMode,
} from '../lib/firebase'
import { LEVELS, QUESTIONS_PER_LAP, buildLap, formatLap, isLevel, pickCircuitIndex, prepareCarLap, type Question } from '../lib/quiz'
import type { CarSet } from '../lib/cars'
import { NameField, ROOM_MODES, roomModeTitle } from './Grid'

const ghost = linkButton.ghost

export default function Room() {
  const nav = useNavigate()
  const code = (useParams().code ?? '').toUpperCase()
  const { circuits, error } = useCircuits()
  const [room, setRoom] = useState<RoomT | null | undefined>(undefined)
  const [name, setName] = useState(getName())
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [loadErr, setLoadErr] = useState<string | null>(null)

  useEffect(() => {
    if (!online) return
    setLoadErr(null)
    return watchRoom(code, setRoom, setLoadErr)
  }, [code])

  // re-register the disconnect handler after a reload
  const rejoined = useRef(false)
  useEffect(() => {
    if (room?.players?.[myId] && !rejoined.current) {
      rejoined.current = true
      joinRoom(code, room.players[myId].name).catch(() => {})
    }
  }, [room, code])

  // keep the automatic clean-up (and the host role) in step with who is in the room
  const latest = useRef(room)
  latest.current = room
  const presenceKey = room ? `${Object.keys(room.players ?? {}).sort().join(',')}|${room.host}` : ''
  useEffect(() => {
    const r = latest.current
    if (r?.players?.[myId]) syncPresence(code, r).catch(() => {})
  }, [presenceKey, code])

  const level = isLevel(room?.level) ? room.level : 'medium'
  const carSet: CarSet = room?.carSet === 'road' || room?.carSet === 'f1' ? room.carSet : 'mix'
  const isCars = room?.mode === 'cars'
  const built = useMemo(
    () => (room ? buildLap(room.mode, room.seed, level, QUESTIONS_PER_LAP, carSet) : []),
    [room?.mode, room?.seed, level, carSet],
  )

  // Guess the car: every driver downloads the same ten photos (from the room's seed) before the lights go out.
  // Starts in the lobby, so the photos are usually ready by the time the host starts the race.
  const [carLap, setCarLap] = useState<{ status: 'loading' | 'error' } | { status: 'ready'; questions: Question[] }>({ status: 'loading' })
  const [photoTry, setPhotoTry] = useState(0)
  useEffect(() => {
    if (!isCars || built.length === 0) return
    let alive = true
    setCarLap({ status: 'loading' })
    prepareCarLap(built).then((qs) => alive && setCarLap(qs ? { status: 'ready', questions: qs } : { status: 'error' }))
    return () => {
      alive = false
    }
  }, [isCars, built, photoTry])
  const questions = isCars ? (carLap.status === 'ready' ? carLap.questions : []) : built
  const raceTitle = room ? (isCars ? `${roomModeTitle(room.mode)} (${carSetTitle(carSet)})` : roomModeTitle(room.mode)) : ''
  const circuit = circuits && room ? circuits[pickCircuitIndex(room.seed, circuits.length)] : null
  const players = useMemo(
    () => Object.entries(room?.players ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt),
    [room?.players],
  )
  const me = room?.players?.[myId]
  const isHost = room?.host === myId

  const onProgress = useCallback(
    (p: { answered: number; correct: number; lapMs: number; done: boolean }) => {
      reportProgress(code, p).catch((e) => report(e, 'room progress'))
      // the finished lap is also saved apart from the room, so the classification outlives it
      const r = latest.current
      const mine = r?.players?.[myId]
      if (p.done && r && mine) saveRaceResult(code, r, { ...mine, ...p }).catch((e) => report(e, 'race result'))
    },
    [code],
  )
  const onFinish = useCallback(() => {}, [])

  // the saved classification of the current race (it stays after everyone has left)
  const [race, setRace] = useState<RaceRecord | null>(null)
  const raceId = room?.status === 'racing' ? raceIdOf(code, room.seed) : null
  useEffect(() => {
    setRace(null)
    if (!raceId) return
    return watchRace(raceId, setRace, () => {})
  }, [raceId])

  /* Leaving only happens with the Leave room (or Quit) button. The phone's back button and links
     out of the room stay on this page and say how to leave instead. */
  const leavingRef = useRef(false)
  const [notice, setNotice] = useState<string | null>(null)
  const inRoom = Boolean(me)
  const racingNow = room?.status === 'racing' && !me?.done
  const leaveHint = racingNow ? 'To leave during a race, tap Quit.' : 'To leave this room, tap Leave room.'
  const hintRef = useRef(leaveHint)
  hintRef.current = leaveHint
  useEffect(() => {
    if (!inRoom) return
    const here = window.location.href
    window.history.pushState({ apexRoom: code }, '', here)
    const onPop = () => {
      if (leavingRef.current) return
      window.history.pushState({ apexRoom: code }, '', here)
      setNotice(hintRef.current)
    }
    const onClick = (e: MouseEvent) => {
      if (leavingRef.current) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a) return
      const url = new URL(a.href, window.location.href)
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname) {
        e.preventDefault()
        e.stopPropagation()
        setNotice(hintRef.current)
      }
    }
    window.addEventListener('popstate', onPop)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('popstate', onPop)
      document.removeEventListener('click', onClick, true)
    }
  }, [inRoom, code])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 3200)
    return () => clearTimeout(t)
  }, [notice])
  const toast = notice && (
    <p role="status" className="fixed inset-x-0 bottom-5 z-[2000] mx-auto w-fit max-w-[92vw] rounded-md border-2 border-cream bg-ink px-5 py-3 text-center font-bold text-cream shadow-[4px_5px_0_#D2421C]">
      {notice}
    </p>
  )

  const leave = async () => {
    leavingRef.current = true
    setLeaving(true)
    try {
      if (room) {
        // leaving mid-race still puts me on the classification, as a retirement
        if (room.status === 'racing' && me && !me.done) await saveRaceResult(code, room, me, true).catch(() => {})
        await leaveRoom(code, room)
      }
    } catch {
      /* already gone */
    }
    nav('/grid', { replace: true })
  }
  const restartForAll = async () => {
    if (!room) return
    setBusy(true)
    try {
      await rematch(code, room, room.mode)
    } finally {
      setBusy(false)
    }
  }
  const start = async () => {
    setBusy(true)
    try {
      await startRace(code)
    } finally {
      setBusy(false)
    }
  }

  if (!online) return <><TopBar /><ErrorFlag message="Multiplayer is off. Add your Firebase keys to .env and restart the dev server." /></>
  if (error) return <><TopBar /><ErrorFlag message={error} /></>
  if (loadErr) return <><TopBar title={`Room ${code}`} /><ErrorFlag message={loadErr} /></>
  if (leaving) return <><TopBar title={`Room ${code}`} /><CarWashLoader label="Heading back to the paddock" /></>
  if (room === undefined || !circuits) return <><TopBar title={`Room ${code}`} /><CarWashLoader label="Finding your room" /></>
  if (room === null)
    return (
      <>
        <TopBar />
        <ErrorFlag message={`Room ${code} doesn't exist or has closed.`} action={<Link className="font-bold underline underline-offset-4 hover:text-poster" to="/grid">Open or join another room</Link>} />
      </>
    )

  /* not on the grid yet */
  if (!me) {
    if (room.status !== 'lobby')
      return (
        <>
          <TopBar />
          <ErrorFlag
            message="This race is already under way. Wait for the host to start a rematch, then join again."
            action={<Link className="font-bold underline underline-offset-4 hover:text-poster" to="/grid">Back to Race friends</Link>}
          />
        </>
      )
    return (
      <>
        <TopBar title={`Room ${code}`} />
        {toast}
        <main className="mx-auto max-w-sm p-6">
          <h1 className="display text-5xl">Join room {code}</h1>
          <p className="mt-2 text-dust">
            {raceTitle}, {LEVELS[level].title}
          </p>
          <div className="mt-6"><NameField value={name} onChange={setName} /></div>
          {err && <p role="alert" className="mt-3 text-marshal">{err}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              loading={busy}
              disabled={!name.trim()}
              onClick={async () => {
                setBusy(true)
                saveName(name.trim())
                try {
                  await joinRoom(code, name.trim())
                } catch (e) {
                  setErr((e as Error).message)
                }
                setBusy(false)
              }}
            >
              Take a grid slot
            </Button>
            <Link to="/grid" className={ghost}>
              Cancel
            </Link>
          </div>
        </main>
      </>
    )
  }

  const share = async () => {
    const url = `${location.origin}/grid/${code}`
    try {
      if (navigator.share) await navigator.share({ title: 'Race me on Apex Atlas', text: `Room code ${code}`, url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      }
    } catch {
      /* share cancelled */
    }
  }

  const toCar = ([id, p]: [string, Player]): Car => ({ id, color: p.color, label: p.name.slice(0, 8), progress: p.answered / QUESTIONS_PER_LAP })

  /* ---------- lobby ---------- */
  if (room.status === 'lobby')
    return (
      <>
        <TopBar title={`Room ${code}`} />
        {toast}
        <main className="mx-auto grid max-w-5xl gap-8 p-4 sm:p-8 lg:grid-cols-2">
          <div>
            <p className="text-dust">Room code</p>
            <p className="timing text-7xl tracking-[0.15em] text-poster">{code}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button tone="ghost" onClick={share}>{copied ? 'Link copied' : 'Share invite link'}</Button>
              <button onClick={leave} className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-display text-lg font-bold text-cream hover:bg-poster">
                Leave room
              </button>
            </div>

            <h2 className="display mt-8 text-3xl">On the grid ({players.length}/8)</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-5">
              {players.map(([id, p], i) => (
                <li key={id} className={`grid-slot flex items-center gap-3 !py-3 ${i % 2 ? 'translate-y-4' : ''}`}>
                  <span className="size-4 shrink-0 rounded-full" style={{ background: p.color }} />
                  <span className="truncate font-semibold">{p.name}{id === myId && ' (you)'}</span>
                  {id === room.host && <span className="ml-auto text-xs text-dust">Host</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            {circuit && <CircuitTrace circuit={circuit} cars={players.map(toCar)} sectors={QUESTIONS_PER_LAP} className="mx-auto w-full max-w-[380px]" />}
            <p className="text-center text-dust">{circuit?.name}</p>
            {isHost ? (
              <>
                <fieldset className="mt-6">
                  <legend className="text-sm text-dust">Race type</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {ROOM_MODES.map((m) => (
                      <button key={m} onClick={() => setRoomMode(code, m as RoomMode)} aria-pressed={room.mode === m} className={`min-h-12 last:col-span-2 rounded-full border-2 px-3 font-bold ${room.mode === m ? 'border-ink bg-ink text-cream hover:bg-[#3a2a21]' : 'border-ink hover:bg-sun'}`}>
                        {roomModeTitle(m)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                {isCars && (
                  <div className="mt-5">
                    <CarSetPicker name="room-carset" value={carSet} onChange={(c) => setRoomCarSet(code, c)} />
                  </div>
                )}
                <div className="mt-5">
                  <LevelPicker value={level} onChange={(l) => setRoomLevel(code, l)} />
                </div>
                <Button className="mt-6 w-full" loading={busy} onClick={start}>
                  Start the race
                </Button>
              </>
            ) : (
              <p className="mt-6 text-center text-lg">
                {raceTitle} on {LEVELS[level].title}. Waiting for the host to start the race.
              </p>
            )}
          </div>
        </main>
      </>
    )

  /* ---------- racing / finished ---------- */
  // saved results (including drivers who already left), plus the cars still on track
  const saved = race?.seed === room.seed ? (race.drivers ?? {}) : {}
  const standings = classify<RaceDriver | Player>([...Object.entries(saved), ...players.filter(([id]) => !saved[id])])
  const isDnf = (p: RaceDriver | Player) => 'dnf' in p && Boolean(p.dnf)

  if (!me.done && isCars && carLap.status !== 'ready')
    return (
      <>
        <TopBar title={`Room ${code}`} />
        {toast}
        {carLap.status === 'error' ? (
          <ErrorFlag
            message="The car photos didn't load. Check your internet connection and try again. The others are already racing."
            action={
              <button onClick={() => setPhotoTry((t) => t + 1)} className="font-bold underline underline-offset-4 hover:text-poster">
                Try again
              </button>
            }
          />
        ) : (
          <CarWashLoader label="Loading the car photos" />
        )}
      </>
    )

  if (!me.done)
    return (
      <>
        <TopBar title={`Room ${code}`} />
        {toast}
        {circuit && (
          <RaceScreen
            key={room.seed}
            questions={questions}
            circuit={circuit}
            myColor={me.color}
            opponents={players.filter(([id]) => id !== myId).map(toCar)}
            onProgress={onProgress}
            onFinish={onFinish}
            penaltyMs={LEVELS[level].penaltyMs}
            levelLabel={isCars ? `${roomModeTitle(room.mode)} | ${carSetTitle(carSet)} | ${LEVELS[level].title}` : `${roomModeTitle(room.mode)} | ${LEVELS[level].title}`}
            onQuit={leave}
            onRestart={isHost ? restartForAll : undefined}
            restartLabel="Restart for everyone"
          />
        )}
      </>
    )

  const allDone = players.every(([, p]) => p.done)
  return (
    <>
      <TopBar title={`Room ${code}`} />
      {toast}
      <main className="mx-auto grid max-w-5xl gap-8 p-4 sm:p-8 lg:grid-cols-2">
        <div>
          <div className="chequer h-3" aria-hidden />
          <h1 className="display mt-4 text-5xl">{allDone ? 'Final classification' : 'Live timing'}</h1>
          <p className="text-dust">
            {raceTitle} on {LEVELS[level].title}.{!allDone && ' Cars still on track update live.'}
          </p>
          <ol className="sheet mt-4 border-t-[3px] border-ink px-3">
            {standings.map(([id, p], i) => (
              <li key={id} className={`flex items-center gap-3 border-b border-line/60 py-3 ${id === myId ? 'bg-sun/40' : ''}`}>
                <span className="timing w-10 text-3xl">P{i + 1}</span>
                <span className="size-3 rounded-full" style={{ background: p.color }} />
                <span className="flex-1 truncate font-semibold">{p.name}</span>
                <span className="text-sm text-dust">{p.correct}/{QUESTIONS_PER_LAP}</span>
                <span className="timing w-28 text-right text-xl">{p.done ? formatLap(p.lapMs) : isDnf(p) ? 'DNF' : `S${p.answered + 1}`}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-dust">
            Saved. This classification stays after everyone leaves: find it on the Race friends page, under Your recent races.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {isHost ? (
              <Button loading={busy} onClick={restartForAll}>
                Rematch
              </Button>
            ) : (
              <p className="w-full text-dust">The host can start a rematch.</p>
            )}
            <button onClick={leave} className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-display text-lg font-bold text-cream hover:bg-poster">
              Leave room
            </button>
          </div>
        </div>
        {circuit && <CircuitTrace circuit={circuit} cars={players.map(toCar)} sectors={QUESTIONS_PER_LAP} className="mx-auto w-full max-w-[420px]" />}
      </main>
    </>
  )
}