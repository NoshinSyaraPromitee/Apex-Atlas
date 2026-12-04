import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LevelPicker from '../components/LevelPicker'
import RiveCar from '../components/RiveCar'
import { Button, ErrorFlag, TopBar } from '../components/ui'
import { createRoom, getName, joinRoom, online, saveName, type RoomMode } from '../lib/firebase'
import { MODE_INFO, saveLevel, savedLevel, type Level } from '../lib/quiz'

export const ROOM_MODES: RoomMode[] = ['flags', 'capitals', 'pin', 'daily']
export const roomModeTitle = (m: RoomMode) => (m === 'daily' ? 'Mixed lap' : MODE_INFO[m].title)

export function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm text-dust">Driver name</span>
      <input
        value={value}
        maxLength={16}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block min-h-12 w-full border-2 border-line bg-tarmac px-3 text-lg outline-none focus:border-marshal"
        placeholder="Mahriz Hossain"
        autoComplete="nickname"
      />
    </label>
  )
}

export default function Grid() {
  const nav = useNavigate()
  const [name, setName] = useState(getName())
  const [mode, setMode] = useState<RoomMode>('flags')
  const [level, setLevel] = useState<Level>(savedLevel())
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'create' | 'join' | null>(null)
  const [err, setErr] = useState<string | null>(null)

  if (!online)
    return (
      <>
        <TopBar />
        <ErrorFlag message="Multiplayer needs a Firebase Realtime Database. Copy .env.example to .env, paste your Firebase web keys, then restart the dev server." />
      </>
    )

  const needName = !name.trim()
  const started = !needName || busy !== null

  const run = async (kind: 'create' | 'join') => {
    setErr(null)
    if (needName) return setErr('Add a driver name so the others can see who you are.')
    setBusy(kind)
    saveName(name.trim())
    try {
      const c = kind === 'create' ? await createRoom(name.trim(), mode, level) : (await joinRoom(code.trim().toUpperCase(), name.trim()), code.trim().toUpperCase())
      nav(`/grid/${c}`)
    } catch (e) {
      setErr((e as Error).message)
      setBusy(null)
    }
  }

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-4xl p-4 sm:p-8">
        <Link to="/" className="inline-flex min-h-10 items-center gap-2 text-dust underline-offset-4 hover:text-chalk hover:underline">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
          Back to the paddock
        </Link>
        <h1 className="display mt-2 text-6xl">Race friends</h1>
        <div className="mt-6 max-w-sm">
          <NameField value={name} onChange={setName} />
        </div>
        {err && <p role="alert" className="sheet mt-4 px-4 py-3 font-medium text-marshal">{err}</p>}

        <div className="mt-8 grid gap-10 md:grid-cols-2">
          <section className="grid-slot" aria-labelledby="create">
            <h2 id="create" className="display text-4xl">Open a room</h2>
            <fieldset className="mt-4">
              <legend className="text-sm text-dust">Race type</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {ROOM_MODES.map((m) => (
                  <label key={m} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-full border-2 px-3 font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-sea ${mode === m ? 'border-ink bg-ink text-cream hover:bg-[#3a2a21]' : 'border-ink hover:bg-sun'}`}>
                    <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
                    {roomModeTitle(m)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-5">
              <LevelPicker
                value={level}
                onChange={(l) => {
                  setLevel(l)
                  saveLevel(l)
                }}
              />
            </div>
            <Button className="mt-5" loading={busy === 'create'} onClick={() => run('create')}>
              Open room
            </Button>
          </section>

          <section className="grid-slot md:translate-y-10" aria-labelledby="join">
            <h2 id="join" className="display text-4xl">Join with a code</h2>
            <label className="mt-4 block">
              <span className="text-sm text-dust">Room code</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
                className="timing mt-1 block min-h-14 w-full border-2 border-line bg-tarmac px-3 text-4xl tracking-[0.3em] outline-none focus:border-marshal"
                placeholder="ABC12"
                inputMode="text"
                autoCapitalize="characters"
              />
            </label>
            <Button className="mt-5" tone="ghost" loading={busy === 'join'} disabled={code.length !== 5} onClick={() => run('join')}>
              Join room
            </Button>
          </section>
        </div>

        {/* the race car: parked in the screen's bottom-right corner on big screens, at the bottom right of the page on phones.
            Engine starts once a driver name is in, revs while a room is opening, and revs while held. */}
        <div className="z-10 ml-auto mt-14 w-60 sm:w-80 lg:fixed lg:bottom-4 lg:right-4 lg:mt-0">
          <RiveCar
            started={started}
            pressed={busy !== null}
            caption={started ? 'Engine on. Press and hold the car to rev it.' : 'Type your driver name to start the engine.'}
            className="h-36 w-full sm:h-52"
          />
        </div>
      </main>
    </>
  )
}