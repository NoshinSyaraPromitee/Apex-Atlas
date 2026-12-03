/** Great-circle distance in km. Points are [lat, lng]. */
export function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b[0] - a[0])
  const dLng = toRad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Project circuit coords ([lng, lat]) into an SVG box, keeping aspect ratio. */
export function projectTrack(coords: [number, number][], size = 400, pad = 24) {
  const lat0 = coords.reduce((s, c) => s + c[1], 0) / coords.length
  const k = Math.cos((lat0 * Math.PI) / 180)
  const pts = coords.map(([lng, lat]) => [lng * k, -lat] as [number, number])
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const w = Math.max(...xs) - minX
  const h = Math.max(...ys) - minY
  const scale = (size - pad * 2) / Math.max(w, h)
  const ox = (size - w * scale) / 2
  const oy = (size - h * scale) / 2
  const out = pts.map(([x, y]) => [ox + (x - minX) * scale, oy + (y - minY) * scale] as [number, number])
  const d = out.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('') + 'Z'
  return { d, points: out }
}

/** Point at fraction t (0..1) along a closed polyline. */
export function pointAlong(points: [number, number][], t: number): [number, number] {
  const closed = [...points, points[0]]
  const segs: number[] = []
  let total = 0
  for (let i = 1; i < closed.length; i++) {
    const l = Math.hypot(closed[i][0] - closed[i - 1][0], closed[i][1] - closed[i - 1][1])
    segs.push(l)
    total += l
  }
  let target = (((t % 1) + 1) % 1) * total
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i]) {
      const f = segs[i] ? target / segs[i] : 0
      const a = closed[i]
      const b = closed[i + 1]
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    }
    target -= segs[i]
  }
  return closed[0]
}