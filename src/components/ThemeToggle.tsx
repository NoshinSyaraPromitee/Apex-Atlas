import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/* Two looks: the 1970s race poster (default) and a dark 70s/80s disco poster.
   The choice is kept on this device and applied before the page draws (see index.html),
   so the page never flashes the wrong colours. */
export type Theme = 'poster' | 'disco'
const KEY = 'apex:theme'
const THEME_COLOR: Record<Theme, string> = { poster: '#D2421C', disco: '#120A1C' }

export function savedTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'disco' ? 'disco' : 'poster'
  } catch {
    return 'poster'
  }
}

function applyTheme(t: Theme) {
  const root = document.documentElement
  if (t === 'disco') root.dataset.theme = 'disco'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[t])
  try {
    localStorage.setItem(KEY, t)
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('apex:theme'))
}

/** Switch looks with a round wipe that grows out of the button. Without View Transitions,
    or with reduced motion, it switches at once. */
function switchTheme(t: Theme, from: HTMLElement) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return applyTheme(t)
  const r = from.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const vt = document.startViewTransition(() => flushSync(() => applyTheme(t)))
  vt.ready
    .then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 600, easing: 'cubic-bezier(.45,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {})
}

/** Round button in the top bar, the same size as the music and sound buttons. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(savedTheme)
  const [bumped, setBumped] = useState(false)
  useEffect(() => {
    const sync = () => setTheme(savedTheme())
    window.addEventListener('apex:theme', sync)
    return () => window.removeEventListener('apex:theme', sync)
  }, [])
  const disco = theme === 'disco'
  return (
    <button
      type="button"
      onClick={(e) => {
        setBumped(true)
        switchTheme(disco ? 'poster' : 'disco', e.currentTarget)
      }}
      aria-pressed={disco}
      aria-label="Disco theme"
      title={disco ? 'Switch to the race poster look' : 'Switch to the disco look'}
      className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink text-ink hover:bg-ink hover:text-cream"
    >
      <svg key={theme} viewBox="0 0 24 24" className={`size-5 ${bumped ? 'ico-pop' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path d="M12 1.5v3.5" />
        <circle cx="12" cy="13.5" r="8" fill={disco ? 'currentColor' : 'none'} fillOpacity={disco ? 0.25 : 0} />
        <path d="M4.3 11.5h15.4M4.3 15.5h15.4M12 5.5c-2.4 2.4-2.4 13.6 0 16M12 5.5c2.4 2.4 2.4 13.6 0 16" strokeWidth={1.4} />
      </svg>
    </button>
  )
}

/* ---------- the disco backdrop ---------- */

type Tile = { lat0: number; lat1: number; lon0: number; lon1: number; jx: number; jy: number; jz: number; shade: number }
type Light = { x: number; y: number; z: number; r: number; g: number; b: number; k: number }

// a real mirror ball: rows of small square mirrors laid along the lines of latitude
function buildTiles(rows: number): Tile[] {
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const tiles: Tile[] = []
  const band = Math.PI / rows
  for (let i = 0; i < rows; i++) {
    const lat0 = -Math.PI / 2 + i * band
    const lat1 = lat0 + band
    const n = Math.max(6, Math.round((2 * Math.PI * Math.cos((lat0 + lat1) / 2)) / band))
    const off = rand() * Math.PI * 2
    for (let j = 0; j < n; j++) {
      const lon0 = off + (j / n) * Math.PI * 2
      // each mirror sits a little crooked, so neighbours catch the light differently
      tiles.push({ lat0, lat1, lon0, lon1: lon0 + (Math.PI * 2) / n, jx: (rand() - 0.5) * 0.14, jy: (rand() - 0.5) * 0.14, jz: (rand() - 0.5) * 0.14, shade: 0.8 + rand() * 0.35 })
    }
  }
  return tiles
}

function light(x: number, y: number, z: number, hex: string, k: number): Light {
  const l = Math.hypot(x, y, z)
  return { x: x / l, y: y / l, z: z / l, r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16), k }
}

// the club lights the mirrors reflect; they stay still while the ball turns
const LIGHTS = [
  light(-0.75, 0.45, 0.5, '#ff3ea5', 1),
  light(0.8, 0.3, 0.5, '#ffc83d', 1),
  light(0.15, -0.7, 0.7, '#4fd0ff', 0.9),
  light(-0.25, 0.8, 0.55, '#fff4e0', 1.1),
  light(0.45, -0.2, 0.85, '#ffffff', 0.7),
  light(-0.55, -0.55, 0.6, '#ff3ea5', 0.8),
  light(0.6, 0.65, 0.45, '#4fd0ff', 0.8),
  light(-0.1, 0.25, 0.95, '#ffc83d', 0.6),
]
const TILT = -0.28 // we look up at the ball a little, so a bit of its underside shows

function drawBall(ctx: CanvasRenderingContext2D, w: number, h: number, tiles: Tile[], rot: number) {
  ctx.clearRect(0, 0, w, h)
  const R = w * 0.46
  const cx = w / 2
  const cy = h - R - w * 0.03
  const ct = Math.cos(TILT)
  const st = Math.sin(TILT)

  // wire and cap it hangs from
  ctx.strokeStyle = 'rgba(205,184,220,0.7)'
  ctx.lineWidth = Math.max(1, w * 0.008)
  ctx.beginPath()
  ctx.moveTo(cx, 0)
  ctx.lineTo(cx, cy - R)
  ctx.stroke()
  const cap = ctx.createLinearGradient(cx - R * 0.09, 0, cx + R * 0.09, 0)
  cap.addColorStop(0, '#5b5566')
  cap.addColorStop(0.45, '#e9e4f0')
  cap.addColorStop(1, '#4a4455')
  ctx.fillStyle = cap
  ctx.fillRect(cx - R * 0.08, cy - R * 1.04, R * 0.16, R * 0.1)

  // the ball's dark body shows as the grout between the mirrors
  const body = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R)
  body.addColorStop(0, '#3b3446')
  body.addColorStop(1, '#0d0a12')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fill()

  // a point on the sphere, turned and tilted, then projected
  const pt = (lat: number, lon: number) => {
    const c = Math.cos(lat)
    const x = c * Math.sin(lon + rot)
    const y = Math.sin(lat)
    const z = c * Math.cos(lon + rot)
    return [x, y * ct - z * st, y * st + z * ct] as const
  }
  const glints: [number, number, number][] = []
  for (const t of tiles) {
    const [nx0, ny0, nz0] = pt((t.lat0 + t.lat1) / 2, (t.lon0 + t.lon1) / 2)
    if (nz0 < 0.04) continue
    let nx = nx0 + t.jx
    let ny = ny0 + t.jy
    let nz = nz0 + t.jz
    const nl = Math.hypot(nx, ny, nz)
    nx /= nl
    ny /= nl
    nz /= nl
    // mirror: reflect the view direction about the tile's face
    const rx = 2 * nz * nx
    const ry = 2 * nz * ny
    const rz = 2 * nz * nz - 1
    // the dim room around it: a soft mix of greys that shifts as the mirror turns
    const room = Math.max(0, Math.min(1, 0.5 + 0.3 * Math.sin(rx * 6.3 + 1.3) * Math.cos(ry * 5.1 - 0.4) + 0.25 * Math.sin(rz * 7.7 + rx * 3.2 + ry * 2)))
    let r = 28 + 190 * room ** 1.4 * t.shade
    let g = r
    let b = r + 10
    let peak = 0
    for (const L of LIGHTS) {
      const d = rx * L.x + ry * L.y + rz * L.z
      if (d <= 0) continue
      const s = (d ** 90 * 1.6 + d ** 12 * 0.28) * L.k
      peak = Math.max(peak, d ** 90 * L.k)
      r += L.r * s
      g += L.g * s
      b += L.b * s
    }
    // mirrors near the rim face away and go darker, which makes the ball look round
    const edge = 0.45 + 0.55 * Math.min(1, nz0 * 1.6)
    r = Math.min(255, r * edge)
    g = Math.min(255, g * edge)
    b = Math.min(255, b * edge)

    const c = [pt(t.lat0, t.lon0), pt(t.lat0, t.lon1), pt(t.lat1, t.lon1), pt(t.lat1, t.lon0)].map(([x, y]) => [cx + x * R, cy - y * R])
    const mx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4
    const my = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4
    const k = 0.88 // leave a thin line of grout around each mirror
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`
    ctx.beginPath()
    c.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, mx + (x - mx) * k, my + (y - my) * k))
    ctx.closePath()
    ctx.fill()
    if (peak > 0.55) glints.push([mx, my, peak])
  }

  // round shading over the whole ball: soft shadow on the lower right, sheen on the upper left
  const shade = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R)
  shade.addColorStop(0, 'rgba(255,255,255,0.16)')
  shade.addColorStop(0.5, 'rgba(255,255,255,0)')
  shade.addColorStop(0.85, 'rgba(18,10,28,0.25)')
  shade.addColorStop(1, 'rgba(18,10,28,0.6)')
  ctx.fillStyle = shade
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fill()

  // star glints where a mirror catches a light head-on
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  glints.sort((a, b) => b[2] - a[2])
  for (const [x, y, p] of glints.slice(0, 7)) {
    const s = R * (0.1 + 0.22 * p)
    const halo = ctx.createRadialGradient(x, y, 0, x, y, s * 0.6)
    halo.addColorStop(0, `rgba(255,250,235,${0.85 * p})`)
    halo.addColorStop(1, 'rgba(255,250,235,0)')
    ctx.fillStyle = halo
    ctx.fillRect(x - s, y - s, s * 2, s * 2)
    ctx.strokeStyle = `rgba(255,250,235,${0.9 * p})`
    ctx.lineWidth = Math.max(1, R * 0.012)
    ctx.beginPath()
    ctx.moveTo(x - s, y)
    ctx.lineTo(x + s, y)
    ctx.moveTo(x, y - s)
    ctx.lineTo(x, y + s)
    ctx.moveTo(x - s * 0.35, y - s * 0.35)
    ctx.lineTo(x + s * 0.35, y + s * 0.35)
    ctx.moveTo(x + s * 0.35, y - s * 0.35)
    ctx.lineTo(x - s * 0.35, y + s * 0.35)
    ctx.stroke()
  }
  ctx.restore()
}

/** The mirror ball, drawn on a canvas and slowly turning. It only runs while the disco look is on
    and the page is visible; with reduced motion it stays still. */
function MirrorBall() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const tiles = buildTiles(20)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let rot = 0.6
    let raf = 0
    let last = 0
    let w = 0
    let h = 0
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = Math.round(canvas.clientWidth * dpr)
      h = Math.round(canvas.clientHeight * dpr)
      if (!w || !h) return
      canvas.width = w
      canvas.height = h
      drawBall(ctx, w, h, tiles, rot)
    }
    const on = () => document.documentElement.dataset.theme === 'disco' && !document.hidden
    const frame = (t: number) => {
      raf = 0
      if (!on()) return
      if (t - last >= 33) {
        // about 30 frames a second is plenty for a slow spin and easy on phone batteries
        rot += Math.min(0.1, (t - last) / 1000) * 0.32
        last = t
        if (w && h) drawBall(ctx, w, h, tiles, rot)
      }
      if (!still.matches) raf = requestAnimationFrame(frame)
    }
    const wake = () => {
      if (!on()) return
      if (!w) size()
      else drawBall(ctx, w, h, tiles, rot)
      if (!raf && !still.matches) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    const ro = new ResizeObserver(size)
    ro.observe(canvas)
    window.addEventListener('apex:theme', wake)
    document.addEventListener('visibilitychange', wake)
    wake()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('apex:theme', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])
  return <canvas ref={ref} className="disco-ball" />
}

/** A mirror ball hanging over a light-dotted dance floor, throwing slow beams and spots of light
    across the room. Fixed behind everything and only drawn in the disco theme. It never takes clicks. */
export function DiscoBackdrop() {
  return (
    <div className="disco-backdrop" aria-hidden>
      <div className="disco-beams" />
      <div className="disco-spots" />
      <div className="disco-floor" />
      <MirrorBall />
    </div>
  )
}