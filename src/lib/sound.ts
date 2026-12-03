/* All sound is synthesised live with Web Audio: no audio files, no licensing issues.
   Music: an original 80s-style synthwave racing loop (A minor, 112 BPM).
   SFX: arcade upshift chime for right answers, tyre skid + thud for wrong ones. */

let ctx: AudioContext | null = null
let noiseBuf: AudioBuffer | null = null

const MUTE_KEY = 'apex:muted'
const MUSIC_KEY = 'apex:music'

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* storage unavailable */
  }
}

export const isMuted = () => read(MUTE_KEY) === '1'
export const isMusicOn = () => read(MUSIC_KEY) !== '0' // on by default
export const setMuted = (m: boolean) => {
  write(MUTE_KEY, m ? '1' : '0')
  if (m) stopMusic()
  else startMusic()
}
export const setMusicOn = (on: boolean) => {
  write(MUSIC_KEY, on ? '1' : '0')
  if (on) startMusic()
  else stopMusic()
}

function audio() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = c.createBufferSource()
  src.buffer = noiseBuf
  src.loop = true
  return src
}
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12)

type NoteOpts = {
  freq: number
  t: number
  dur: number
  type?: OscillatorType
  vol?: number
  attack?: number
  cutoff?: number
  glideTo?: number
}

/** one enveloped oscillator note */
function note(c: AudioContext, out: AudioNode, { freq, t, dur, type = 'square', vol = 0.1, attack = 0.005, cutoff, glideTo }: NoteOpts) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let node: AudioNode = o
  if (cutoff) {
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = cutoff
    o.connect(f)
    node = f
  }
  node.connect(g).connect(out)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/* ------------------------------------------------------------------ */
/* Sound effects                                                       */
/* ------------------------------------------------------------------ */
function sfxOut() {
  if (isMuted()) return null
  try {
    return audio()
  } catch {
    return null
  }
}

export const sfx = {
  /** start-light beep */
  light: () => {
    const c = sfxOut()
    if (c) note(c, c.destination, { freq: 523, t: c.currentTime, dur: 0.18, vol: 0.08, cutoff: 3000 })
  },
  /** lights out: bright two-tone blip */
  go: () => {
    const c = sfxOut()
    if (!c) return
    const t = c.currentTime
    note(c, c.destination, { freq: 1047, t, dur: 0.12, vol: 0.09 })
    note(c, c.destination, { freq: 1568, t: t + 0.1, dur: 0.3, vol: 0.09 })
  },
  /** right answer: quick upshift whoosh + arcade chime arpeggio */
  correct: () => {
    const c = sfxOut()
    if (!c) return
    const t = c.currentTime
    note(c, c.destination, { freq: 180, glideTo: 520, t, dur: 0.14, type: 'sawtooth', vol: 0.05, cutoff: 1800 })
    ;[72, 76, 79, 84].forEach((m, i) =>
      note(c, c.destination, { freq: mtof(m), t: t + 0.06 + i * 0.055, dur: i === 3 ? 0.32 : 0.1, type: 'square', vol: 0.07, cutoff: 4000 }),
    )
  },
  /** wrong answer: tyre skid then a dull thud */
  wrong: () => {
    const c = sfxOut()
    if (!c) return
    const t = c.currentTime
    const n = noise(c)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 9
    bp.frequency.setValueAtTime(2400, t)
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.45)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    n.connect(bp).connect(g).connect(c.destination)
    n.start(t)
    n.stop(t + 0.55)
    note(c, c.destination, { freq: 110, glideTo: 40, t: t + 0.42, dur: 0.3, type: 'sine', vol: 0.4 })
    note(c, c.destination, { freq: mtof(52), t: t + 0.45, dur: 0.35, type: 'sawtooth', vol: 0.04, cutoff: 500 })
  },
  /** engine rev (track explorer) */
  rev: () => {
    const c = sfxOut()
    if (!c) return
    const t = c.currentTime
    note(c, c.destination, { freq: 70, glideTo: 260, t, dur: 0.5, type: 'sawtooth', vol: 0.05, cutoff: 1200 })
    note(c, c.destination, { freq: 260, glideTo: 110, t: t + 0.5, dur: 0.45, type: 'sawtooth', vol: 0.04, cutoff: 1000 })
  },
}

/* ------------------------------------------------------------------ */
/* Background music: original synthwave loop, scheduled ahead of time  */
/* ------------------------------------------------------------------ */
const BPM = 112
const STEP = 60 / BPM / 4 // one 16th note
// Am - F - C - G, one bar each (MIDI notes)
const CHORDS = [
  { root: 33, tones: [57, 60, 64] },
  { root: 29, tones: [53, 57, 60] },
  { root: 36, tones: [55, 60, 64] },
  { root: 31, tones: [55, 59, 62] },
]
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3]
const LEAD = [76, 0, 0, 74, 0, 72, 0, 0, 71, 0, 0, 0, 72, 0, 74, 0]

let master: GainNode | null = null
let echo: DelayNode | null = null
let timer: number | null = null
let nextTime = 0
let step = 0

function scheduleStep(c: AudioContext, s: number, t: number) {
  if (!master || !echo) return
  const bar = Math.floor(s / 16) % 4
  const pos = s % 16
  const ch = CHORDS[bar]
  const phrase = Math.floor(s / 64) % 2 // the second time round adds the lead hook

  // kick
  if (pos === 0 || pos === 8 || (bar === 3 && pos === 14)) {
    note(c, master, { freq: 150, glideTo: 42, t, dur: 0.28, type: 'sine', vol: 0.9 })
  }
  // big 80s snare with a long tail into the echo
  if (pos === 4 || pos === 12) {
    const n = noise(c)
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1200
    const g = c.createGain()
    g.gain.setValueAtTime(0.35, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    n.connect(hp).connect(g)
    g.connect(master)
    g.connect(echo)
    n.start(t)
    n.stop(t + 0.35)
    note(c, master, { freq: 190, glideTo: 140, t, dur: 0.12, type: 'triangle', vol: 0.3 })
  }
  // hi-hats on 8ths, open on the off-beat
  if (pos % 2 === 0) {
    const n = noise(c)
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 7000
    const g = c.createGain()
    const open = pos % 4 === 2
    g.gain.setValueAtTime(open ? 0.12 : 0.07, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + (open ? 0.12 : 0.04))
    n.connect(hp).connect(g).connect(master)
    n.start(t)
    n.stop(t + 0.15)
  }

  // driving octave bass on 8th notes
  if (pos % 2 === 0) {
    const m = ch.root + 12 + (pos % 4 === 2 ? 12 : 0)
    note(c, master, { freq: mtof(m), t, dur: STEP * 1.8, type: 'sawtooth', vol: 0.22, cutoff: 700 })
  }

  // shimmering arpeggio through the echo
  const tones = [...ch.tones, ch.tones[0] + 12, ch.tones[1] + 12]
  const a = tones[ARP[pos]] + 12
  note(c, master, { freq: mtof(a), t, dur: STEP * 0.9, type: 'square', vol: 0.035, cutoff: 2600 })
  note(c, echo, { freq: mtof(a), t, dur: STEP * 0.9, type: 'square', vol: 0.03, cutoff: 2600 })

  // warm pad at the start of each bar
  if (pos === 0) {
    const len = STEP * 16
    for (const m of ch.tones)
      for (const det of [-7, 7]) {
        const o = c.createOscillator()
        const f = c.createBiquadFilter()
        const g = c.createGain()
        o.type = 'sawtooth'
        o.frequency.value = mtof(m)
        o.detune.value = det
        f.type = 'lowpass'
        f.frequency.value = 1100
        g.gain.setValueAtTime(0.0001, t)
        g.gain.linearRampToValueAtTime(0.022, t + 0.35)
        g.gain.setValueAtTime(0.022, t + len - 0.2)
        g.gain.linearRampToValueAtTime(0.0001, t + len)
        o.connect(f).connect(g).connect(master)
        o.start(t)
        o.stop(t + len + 0.05)
      }
  }

  // lead hook on bars 3-4 of every other phrase
  if (phrase === 1 && bar >= 2) {
    const m = LEAD[pos]
    if (m) {
      const tm = bar === 3 ? m - 2 : m
      note(c, master, { freq: mtof(tm), t, dur: STEP * 2.5, type: 'sawtooth', vol: 0.06, attack: 0.02, cutoff: 3200 })
      note(c, echo, { freq: mtof(tm), t, dur: STEP * 2.5, type: 'sawtooth', vol: 0.04, attack: 0.02, cutoff: 3200 })
    }
  }
}

export function startMusic() {
  if (timer !== null || isMuted() || !isMusicOn()) return
  let c: AudioContext
  try {
    c = audio()
  } catch {
    return
  }
  const m = c.createGain()
  m.gain.setValueAtTime(0.0001, c.currentTime)
  m.gain.exponentialRampToValueAtTime(0.16, c.currentTime + 2) // fade in
  m.connect(c.destination)

  const e = c.createDelay(1)
  e.delayTime.value = STEP * 3
  const fb = c.createGain()
  fb.gain.value = 0.35
  const wet = c.createGain()
  wet.gain.value = 0.6
  e.connect(fb).connect(e)
  e.connect(wet).connect(m)

  master = m
  echo = e
  nextTime = c.currentTime + 0.1
  step = 0
  timer = window.setInterval(() => {
    while (nextTime < c.currentTime + 0.2) {
      scheduleStep(c, step, nextTime)
      nextTime += STEP
      step = (step + 1) % 128
    }
  }, 40)
}

export function stopMusic() {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
  if (ctx && master) {
    const m = master
    const e = echo
    const now = ctx.currentTime
    m.gain.cancelScheduledValues(now)
    m.gain.setValueAtTime(Math.max(m.gain.value, 0.0001), now)
    m.gain.exponentialRampToValueAtTime(0.0001, now + 0.6)
    setTimeout(() => {
      m.disconnect()
      e?.disconnect()
    }, 700)
  }
  master = null
  echo = null
}

/** Browsers only allow audio after the first tap or key press. */
export function armMusicOnFirstGesture() {
  const go = () => {
    startMusic()
    window.removeEventListener('pointerdown', go)
    window.removeEventListener('keydown', go)
  }
  window.addEventListener('pointerdown', go)
  window.addEventListener('keydown', go)
}