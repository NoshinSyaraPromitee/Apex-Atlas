import countries from '../data/countries.json'
import type { Feature, FeatureCollection, LineString, MultiPolygon, Polygon } from 'geojson'

export type Country = {
  cca2: string
  ccn3: string
  name: string
  capital: string
  region: string
  subregion: string
  independent: boolean
  latlng: [number, number]
  area: number
}

export const COUNTRIES = countries as Country[]

export const byCca2 = new Map(COUNTRIES.map((c) => [c.cca2, c]))
export const byCcn3 = new Map(COUNTRIES.filter((c) => c.ccn3).map((c) => [c.ccn3, c]))

/* ---------- F1 circuits (bacinger/f1-circuits, MIT) ---------- */
export type Circuit = {
  id: string
  cca2: string
  name: string
  location: string
  opened: number
  firstgp: number
  length: number
  altitude: number
  coords: [number, number][] // [lng, lat]
}

let circuitsPromise: Promise<Circuit[]> | null = null
export function loadCircuits(): Promise<Circuit[]> {
  circuitsPromise ??= fetch('/data/f1-circuits.geojson')
    .then((r) => {
      if (!r.ok) throw new Error('Circuit data did not load. Check public/data/f1-circuits.geojson.')
      return r.json() as Promise<FeatureCollection<LineString>>
    })
    .then((fc) =>
      fc.features.map((f) => {
        const p = f.properties as Record<string, string | number>
        return {
          id: String(p.id),
          cca2: String(p.id).slice(0, 2).toUpperCase(),
          name: String(p.Name),
          location: String(p.Location),
          opened: Number(p.opened),
          firstgp: Number(p.firstgp),
          length: Number(p.length),
          altitude: Number(p.altitude),
          coords: f.geometry.coordinates as [number, number][],
        }
      }),
    )
    .catch((e) => {
      circuitsPromise = null
      throw e
    })
  return circuitsPromise
}

/* ---------- world polygons (Natural Earth via world-atlas) ---------- */
export type CountryFeature = Feature<Polygon | MultiPolygon, { ccn3: string; name: string; color: number }>

/** Map fill colours. Neighbouring countries never share one. */
export const MAP_COLORS = ['#F2A23A', '#E8704A', '#E9C77F', '#C98BB9', '#8FB3C4', '#D9B08C', '#B9C48A']

let worldPromise: Promise<CountryFeature[]> | null = null
export function loadWorld(): Promise<CountryFeature[]> {
  worldPromise ??= Promise.all([import('world-atlas/countries-50m.json'), import('topojson-client')]).then(
    ([topoMod, topojson]) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const topo = (topoMod as any).default ?? topoMod
      const fc = topojson.feature(topo, topo.objects.countries) as unknown as FeatureCollection<
        Polygon | MultiPolygon,
        { name: string }
      >
      const colors = colorCountries(topojson.neighbors(topo.objects.countries.geometries))
      return fc.features.map((f, i) => ({
        ...f,
        geometry: unwrapAntimeridian(f.geometry),
        properties: { ccn3: String(f.id ?? ''), name: f.properties.name, color: colors[i] },
      }))
    },
  )
  return worldPromise
}

function unwrapAntimeridian(g: Polygon | MultiPolygon): Polygon | MultiPolygon {
  const fixRing = (ring: number[][]) => {
    const lngs = ring.map((p) => p[0])
    if (Math.max(...lngs) - Math.min(...lngs) <= 180) return ring
    return ring.map(([lng, lat]) => [lng < 0 ? lng + 360 : lng, lat])
  }
  if (g.type === 'Polygon') return { ...g, coordinates: g.coordinates.map(fixRing) }
  return { ...g, coordinates: g.coordinates.map((poly) => poly.map(fixRing)) }
}

function colorCountries(neighbors: number[][]) {
  const out = new Array<number>(neighbors.length).fill(-1)
  const count = new Array<number>(MAP_COLORS.length).fill(0)
  const order = neighbors.map((n, i) => [i, n.length]).sort((a, b) => b[1] - a[1] || a[0] - b[0])
  for (const [i] of order) {
    const used = new Set(neighbors[i].map((j) => out[j]))
    const free = MAP_COLORS.map((_, c) => c).filter((c) => !used.has(c))
    const pool = free.length ? free : MAP_COLORS.map((_, c) => c)
    const c = pool.reduce((best, k) => (count[k] < count[best] ? k : best), pool[0])
    out[i] = c
    count[c]++
  }
  return out
}