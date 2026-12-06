/* All sound is synthesised live with Web Audio: no audio files, no licensing issues.
   Music: a radio of original 70s/80s-style racing tracks that plays without end. Each track
   rebuilds its sections and melody as it goes, and moves into the next track with a DJ-style
   mashup (the new track's riffs over the old beat, a tempo glide, then a key change).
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
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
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
/* Background music: an endless radio of original tracks               */
/* ------------------------------------------------------------------ */
type Quality = 'm' | 'M' | 'm7' | '7' | 'M7' | 'sus'
const SHAPES: Record<Quality, number[]> = { m: [0, 3, 7], M: [0, 4, 7], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], M7: [0, 4, 7, 11], sus: [0, 5, 7] }
type Chord = [offset: number, quality: Quality]
type Drums = { kick: number[]; snare: number[]; ghost?: number[]; hats: 8 | 16; open: number[]; clap?: boolean }
type Song = {
  name: string
  bpm: number
  /** key root as a MIDI note in the middle register */
  key: number
  /** one chord per bar, four bars */
  chords: Chord[]
  drums: Drums
  /** 16 steps: semitones above the bass root, or null for a rest */
  bass: (number | null)[]
  bassWave: OscillatorType
  bassCut: number
  /** 16 steps: index into the chord's tones (0-5) */
  arp: number[]
  arpWave: OscillatorType
  /** 16 steps: where the lead plays */
  leadRhythm: number[]
  leadWave: OscillatorType
  leadCut: number
  /** how long lead notes ring, in steps */
  leadLen: number
}

const _ = null
const DRUMS: Record<string, Drums> = {
  drive: { kick: [0, 8], snare: [4, 12], hats: 8, open: [2, 6, 10, 14] },
  disco: { kick: [0, 4, 8, 12], snare: [4, 12], hats: 16, open: [2, 6, 10, 14], clap: true },
  funk: { kick: [0, 7, 10], snare: [4, 12], ghost: [9, 15], hats: 16, open: [14] },
  half: { kick: [0, 10], snare: [8], hats: 8, open: [6, 14] },
  break: { kick: [0, 3, 10], snare: [4, 12], ghost: [7, 14], hats: 8, open: [10] },
}

/** Original tracks, written for the game. None of them quotes an existing song. */
const SONGS: Song[] = [
  {
    name: 'Neon Apex',
    bpm: 112,
    key: 57, // A minor: Am F C G
    chords: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']],
    drums: DRUMS.drive,
    bass: [0, _, 12, _, 0, _, 12, _, 0, _, 12, _, 0, _, 12, _],
    bassWave: 'sawtooth',
    bassCut: 700,
    arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3],
    arpWave: 'square',
    leadRhythm: [0, 3, 5, 8, 12, 14],
    leadWave: 'sawtooth',
    leadCut: 3200,
    leadLen: 2.5,
  },
  {
    name: 'Monza Nights',
    bpm: 120,
    key: 52, // E minor italo disco: Em C G D
    chords: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']],
    drums: DRUMS.disco,
    bass: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12],
    bassWave: 'sawtooth',
    bassCut: 900,
    arp: [0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 2, 1, 3, 5, 3],
    arpWave: 'sawtooth',
    leadRhythm: [0, 2, 4, 6, 10, 12],
    leadWave: 'square',
    leadCut: 2800,
    leadLen: 1.8,
  },
  {
    name: 'Pit Lane Funk',
    bpm: 104,
    key: 50, // D dorian: Dm7 Dm7 G7 G7
    chords: [[0, 'm7'], [0, 'm7'], [5, '7'], [5, '7']],
    drums: DRUMS.funk,
    bass: [0, _, _, 12, _, _, 0, _, _, 10, _, 12, _, 7, _, _],
    bassWave: 'square',
    bassCut: 600,
    arp: [3, 0, 1, 2, 3, 2, 1, 0, 3, 1, 2, 0, 3, 2, 1, 2],
    arpWave: 'triangle',
    leadRhythm: [2, 3, 6, 9, 11, 14],
    leadWave: 'square',
    leadCut: 2200,
    leadLen: 1.2,
  },
  {
    name: 'Sunset Straight',
    bpm: 96,
    key: 53, // F major: F Am Bb C
    chords: [[0, 'M7'], [4, 'm'], [5, 'M'], [7, 'sus']],
    drums: DRUMS.half,
    bass: [0, _, _, _, _, _, _, 7, _, _, 0, _, _, _, 12, _],
    bassWave: 'triangle',
    bassCut: 500,
    arp: [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 4, 3],
    arpWave: 'triangle',
    leadRhythm: [0, 4, 6, 8, 12],
    leadWave: 'triangle',
    leadCut: 2000,
    leadLen: 3.5,
  },
  {
    name: 'Turbo Lag',
    bpm: 128,
    key: 48, // C minor: Cm Ab Eb Bb
    chords: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']],
    drums: DRUMS.disco,
    bass: [0, 0, 12, 0, 0, 12, 0, 0, 12, 0, 0, 12, 0, 0, 12, 0],
    bassWave: 'sawtooth',
    bassCut: 1100,
    arp: [0, 1, 2, 0, 1, 2, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3],
    arpWave: 'square',
    leadRhythm: [0, 3, 6, 8, 11, 14],
    leadWave: 'sawtooth',
    leadCut: 3600,
    leadLen: 2,
  },
  {
    name: 'Chicane Dreams',
    bpm: 116,
    key: 59, // B minor: Bm G D A
    chords: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']],
    drums: DRUMS.drive,
    bass: [0, _, 0, 12, _, 0, 12, _, 0, _, 0, 12, _, 0, 12, _],
    bassWave: 'sawtooth',
    bassCut: 800,
    arp: [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 1, 0, 2, 1, 3],
    arpWave: 'square',
    leadRhythm: [0, 2, 3, 8, 10, 11],
    leadWave: 'square',
    leadCut: 3000,
    leadLen: 2,
  },
  {
    name: 'Last Lap Rush',
    bpm: 134,
    key: 55, // G minor: Gm Eb F Dm
    chords: [[0, 'm'], [-4, 'M'], [-2, 'M'], [-5, 'm']],
    drums: DRUMS.break,
    bass: [0, _, 0, _, 12, _, 0, 10, _, 0, _, 7, 12, _, 10, _],
    bassWave: 'sawtooth',
    bassCut: 950,
    arp: [0, 1, 2, 1, 3, 2, 4, 3, 0, 1, 2, 1, 3, 2, 4, 5],
    arpWave: 'sawtooth',
    leadRhythm: [0, 1, 4, 6, 8, 12, 13],
    leadWave: 'sawtooth',
    leadCut: 3400,
    leadLen: 1.5,
  },
  {
    name: 'Grid Walk',
    bpm: 100,
    key: 55, // G major: G Em C D
    chords: [[0, 'M'], [-3, 'm7'], [5, 'M7'], [7, 'M']],
    drums: DRUMS.funk,
    bass: [0, _, 7, _, 12, _, 7, _, 0, _, 7, _, 12, 10, 7, _],
    bassWave: 'triangle',
    bassCut: 700,
    arp: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 4, 3, 2, 1],
    arpWave: 'triangle',
    leadRhythm: [0, 3, 6, 10, 12],
    leadWave: 'triangle',
    leadCut: 2400,
    leadLen: 2.5,
  },
]

/** chord tones in the middle register, plus the next two up an octave (six notes for arpeggios) */
function voicing(song: Song, ch: Chord) {
  let base = song.key + ch[0]
  while (base < 55) base += 12
  while (base > 66) base -= 12
  const t = SHAPES[ch[1]].map((i) => base + i)
  return [...t, t[0] + 12, t[1] + 12, t[2] + 12].slice(0, 6)
}
function bassRoot(song: Song, ch: Chord) {
  let r = song.key + ch[0] - 24
  while (r < 28) r += 12
  while (r > 39) r -= 12
  return r
}

/** A fresh 4-bar lead line over the song's chords: chord tones, mostly stepwise, the same
    contour in bars 1-2 and 3-4 so it sounds like a hook, with a new ending each time. */
function newMelody(song: Song, chords: Chord[]) {
  const out = new Array<number>(64).fill(0)
  const moves = song.leadRhythm.map(() => Math.floor(Math.random() * 5) - 2)
  let prev = 76
  for (let bar = 0; bar < 4; bar++) {
    const pcs = new Set(SHAPES[chords[bar][1]].map((i) => (((song.key + chords[bar][0] + i) % 12) + 12) % 12))
    const pool: number[] = []
    for (let m = 67; m <= 86; m++) if (pcs.has(m % 12)) pool.push(m)
    song.leadRhythm.forEach((pos, k) => {
      if (bar === 3 && Math.random() < 0.35) return // leave space at the end of the phrase
      let i = pool.reduce((best, m, j) => (Math.abs(m - prev) < Math.abs(pool[best] - prev) ? j : best), 0)
      const move = bar === 3 ? Math.floor(Math.random() * 5) - 2 : moves[k]
      i = Math.max(0, Math.min(pool.length - 1, i + move))
      prev = pool[i]
      out[bar * 16 + pos] = prev
    })
  }
  return out
}

type Section = 'groove' | 'full' | 'break' | 'lift' | 'mash'
/** a track's running order, in 8-bar blocks: a little different every time it comes round */
function newPlan(): Section[] {
  const plan: Section[] = ['groove', 'full']
  plan.push(Math.random() < 0.6 ? 'break' : 'lift')
  plan.push('full')
  if (Math.random() < 0.5) plan.push(Math.random() < 0.5 ? 'lift' : 'full')
  plan.push('mash')
  return plan
}
function pickNext(after: Song) {
  const others = SONGS.filter((s) => s !== after && s !== recent)
  return others[Math.floor(Math.random() * others.length)]
}

let master: GainNode | null = null
let echo: DelayNode | null = null
let timer: number | null = null
let nextTime = 0
let song = SONGS[0]
let incoming = SONGS[1]
let recent: Song | null = null
let plan: Section[] = []
let sec = 0
let bar = 0
let pos = 0
let melody: number[] = []
let nextMelody: number[] = []
let fillBar = false

export const nowPlaying = () => song.name

function startTrack(s: Song, first: boolean) {
  recent = song
  song = s
  incoming = pickNext(s)
  plan = first ? ['lift', ...newPlan()] : newPlan()
  sec = 0
  bar = 0
  pos = 0
  melody = newMelody(song, song.chords)
  nextMelody = newMelody(incoming, song.chords)
}

function hit(c: AudioContext, out: AudioNode, t: number, hp: number, vol: number, len: number, extra?: AudioNode) {
  const n = noise(c)
  const f = c.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = hp
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  n.connect(f).connect(g)
  g.connect(out)
  if (extra) g.connect(extra)
  n.start(t)
  n.stop(t + len + 0.02)
}

/** schedule one 16th-note step of the radio; returns its length in seconds */
function scheduleStep(c: AudioContext, t: number): number {
  if (!master || !echo) return 0.1
  const section = plan[sec]
  const mash = section === 'mash'
  // during a mashup the tempo glides from this track to the next across the 8 bars
  const bpm = mash ? song.bpm + ((incoming.bpm - song.bpm) * (bar * 16 + pos)) / 128 : song.bpm
  const step = 60 / bpm / 4
  // bars 1-4 of the mashup: the next track's riffs over this track's beat and chords.
  // bars 5-8: the next track's chords and bass take over, this track's beat carries on.
  const harmony = mash && bar >= 4 ? incoming : song
  const riffs = mash ? incoming : song
  const ch = harmony.chords[bar % 4]
  const tones = voicing(harmony, ch)
  const drums = song.drums
  const drumsOn = section !== 'break' && !(mash && bar === 7 && pos >= 8)
  const lastBar = bar === 7

  if (pos === 0) {
    fillBar = lastBar && Math.random() < 0.7
    if (bar === 0 || (mash && bar === 4)) hit(c, master, t, 3000, 0.18, 1.6, echo) // crash
    if (mash && bar === 3) {
      // riser into the key change
      const n = noise(c)
      const f = c.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 4
      f.frequency.setValueAtTime(400, t)
      f.frequency.exponentialRampToValueAtTime(6000, t + step * 16)
      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.12, t + step * 15)
      g.gain.exponentialRampToValueAtTime(0.0001, t + step * 16.5)
      n.connect(f).connect(g).connect(master)
      n.start(t)
      n.stop(t + step * 17)
    }
    if (bar === 0 || (mash && bar === 4)) echo.delayTime.linearRampToValueAtTime(Math.min(0.95, step * 3), t + 0.05)
  }

  if (drumsOn) {
    if (fillBar && pos >= 12) {
      hit(c, master, t, 1200, 0.22 + (pos - 12) * 0.04, 0.12)
    } else {
      if (drums.kick.includes(pos) || (bar % 4 === 3 && pos === 14 && drums === DRUMS.drive))
        note(c, master, { freq: 150, glideTo: 42, t, dur: 0.28, type: 'sine', vol: 0.9 })
      if (drums.snare.includes(pos)) {
        hit(c, master, t, drums.clap ? 1600 : 1200, drums.clap ? 0.3 : 0.35, drums.clap ? 0.18 : 0.32, echo)
        if (!drums.clap) note(c, master, { freq: 190, glideTo: 140, t, dur: 0.12, type: 'triangle', vol: 0.3 })
      }
      if (drums.ghost?.includes(pos)) hit(c, master, t, 1500, 0.09, 0.08)
    }
    if (drums.hats === 16 || pos % 2 === 0) {
      const open = drums.open.includes(pos)
      hit(c, master, t, 7000, open ? 0.11 : pos % 2 ? 0.035 : 0.06, open ? 0.12 : 0.04)
    }
  }

  // bass
  if (section !== 'break') {
    const b = harmony.bass[pos]
    if (b !== null) {
      const m = bassRoot(harmony, ch) + 12 + b
      note(c, master, { freq: mtof(m), t, dur: step * 1.6, type: harmony.bassWave, vol: 0.2, cutoff: harmony.bassCut })
    }
  }

  // arpeggio, through the echo
  if (section !== 'groove' || bar >= 4) {
    const a = tones[riffs.arp[pos] % tones.length] + 12
    const v = section === 'break' ? 0.045 : 0.032
    note(c, master, { freq: mtof(a), t, dur: step * 0.9, type: riffs.arpWave, vol: v, cutoff: 2600 })
    note(c, echo, { freq: mtof(a), t, dur: step * 0.9, type: riffs.arpWave, vol: v * 0.8, cutoff: 2600 })
  }

  // warm pad at the start of each bar
  if (pos === 0 && section !== 'groove') {
    const len = step * 16
    for (const m of tones.slice(0, 3))
      for (const det of [-7, 7]) {
        const o = c.createOscillator()
        const f = c.createBiquadFilter()
        const g = c.createGain()
        o.type = 'sawtooth'
        o.frequency.value = mtof(m)
        o.detune.value = det
        f.type = 'lowpass'
        f.frequency.value = section === 'break' ? 1600 : 1100
        g.gain.setValueAtTime(0.0001, t)
        g.gain.linearRampToValueAtTime(0.02, t + 0.3)
        g.gain.setValueAtTime(0.02, t + len - 0.2)
        g.gain.linearRampToValueAtTime(0.0001, t + len)
        o.connect(f).connect(g).connect(master)
        o.start(t)
        o.stop(t + len + 0.05)
      }
  }

  // lead hook
  const leadOn = section === 'full' || section === 'lift' || (section === 'break' && bar >= 4) || mash
  if (leadOn) {
    const line = mash ? nextMelody : melody
    const m = line[(bar % 4) * 16 + pos]
    if (m) {
      const dur = step * riffs.leadLen
      note(c, master, { freq: mtof(m), t, dur, type: riffs.leadWave, vol: 0.055, attack: 0.02, cutoff: riffs.leadCut })
      note(c, echo, { freq: mtof(m), t, dur, type: riffs.leadWave, vol: 0.035, attack: 0.02, cutoff: riffs.leadCut })
    }
  }

  // move on one step
  pos++
  if (pos === 16) {
    pos = 0
    bar++
    if (mash && bar === 4) nextMelody = newMelody(incoming, incoming.chords) // the next track's hook, now in its own key
    if (bar === 8) {
      bar = 0
      if (mash) startTrack(incoming, false)
      else {
        sec++
        // a new hook every other block keeps a long session from repeating
        if (Math.random() < 0.5) melody = newMelody(song, song.chords)
        if (plan[sec] === 'mash') nextMelody = newMelody(incoming, song.chords)
      }
    }
  }
  return step
}

export function startMusic() {
  if (timer !== null || isMuted() || !isMusicOn()) return
  let c: AudioContext
  try {
    c = audio()
  } catch {
    return
  }
  const begin = () => {
    if (timer !== null || master) return
    const now = c.currentTime
    const m = c.createGain()
    // short, audible fade-in: the beat is there within a fraction of a second
    m.gain.setValueAtTime(0.05, now)
    m.gain.linearRampToValueAtTime(0.16, now + 0.35)
    m.connect(c.destination)

    const e = c.createDelay(1)
    e.delayTime.value = 0.4
    const fb = c.createGain()
    fb.gain.value = 0.35
    const wet = c.createGain()
    wet.gain.value = 0.6
    e.connect(fb).connect(e)
    e.connect(wet).connect(m)

    master = m
    echo = e
    startTrack(SONGS[Math.floor(Math.random() * SONGS.length)], true)
    nextTime = now + 0.02
    const tick = () => {
      // look further ahead when the tab is in the background, where timers only run about once a second
      const ahead = document.hidden ? 1.6 : 0.2
      while (nextTime < c.currentTime + ahead) nextTime += scheduleStep(c, nextTime)
    }
    tick()
    timer = window.setInterval(tick, 25)
  }
  // a suspended context (first tap on phones) starts the moment it is running, not on the next timer tick
  if (c.state === 'running') begin()
  else {
    timer = -1 // reserved while waking up
    c.resume()
      .catch(() => {})
      .then(() => {
        if (timer !== -1) return // turned off meanwhile
        timer = null
        begin()
      })
  }
}

export function stopMusic() {
  if (timer !== null) {
    if (timer !== -1) clearInterval(timer)
    timer = null
  }
  if (ctx && master) {
    const m = master
    const e = echo
    const now = ctx.currentTime
    m.gain.cancelScheduledValues(now)
    m.gain.setValueAtTime(Math.max(m.gain.value, 0.0001), now)
    m.gain.exponentialRampToValueAtTime(0.0001, now + 0.4)
    setTimeout(() => {
      m.disconnect()
      e?.disconnect()
    }, 500)
  }
  master = null
  echo = null
}

/** Browsers only allow audio after the first tap or key press. The audio engine is woken on that
    first gesture (even with music off), so later taps on the music button start it straight away. */
export function armMusicOnFirstGesture() {
  const go = () => {
    try {
      const c = audio()
      noise(c)
    } catch {
      /* no Web Audio */
    }
    startMusic()
    window.removeEventListener('pointerdown', go)
    window.removeEventListener('keydown', go)
  }
  window.addEventListener('pointerdown', go)
  window.addEventListener('keydown', go)
}