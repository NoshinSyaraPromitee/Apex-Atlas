import countries from '../data/countries.json'
import type { Feature, FeatureCollection, LineString, MultiPolygon, Polygon } from 'geojson'

export type Country = {
  cca2: string
  ccn3: string
  name: string
  /** other names a typed answer may use, e.g. "UK", "Ivory Coast", "Burma" */
  alt?: string[]
  capital: string
  /** every capital a typed answer may use (South Africa has three) */
  capitals?: string[]
  region: string
  subregion: string
  independent: boolean
  latlng: [number, number]
  area: number
  /** the hint shown on a flag question when this isn't an independent country, e.g. "Territory" */
  tag?: string
}

/** Left out of the game on purpose: never asked about, and grey and untappable on the maps. */
export const LEFT_OUT = new Set(['IL'])
const LEFT_OUT_CCN3 = new Set(['376'])

export const COUNTRIES = (countries as Country[]).filter((c) => !LEFT_OUT.has(c.cca2))

/** Flags with no country of their own on the map, used only in Hard flag questions.
    The flag files are on Cloudinary like the rest (apex-atlas/flags/<code>), with copies in public/flags. */
const flagOnly = (cca2: string, name: string, tag: string, region: string, subregion: string, latlng: [number, number], alt: string[] = []): Country => ({
  cca2,
  ccn3: '',
  name,
  alt,
  capital: '',
  region,
  subregion,
  independent: false,
  latlng,
  area: 0,
  tag,
})
export const FLAG_ONLY: Country[] = [
  flagOnly('GB-ENG', 'England', 'Home nation', 'Europe', 'Northern Europe', [52.5, -1.5]),
  flagOnly('GB-SCT', 'Scotland', 'Home nation', 'Europe', 'Northern Europe', [56.8, -4.2]),
  flagOnly('GB-WLS', 'Wales', 'Home nation', 'Europe', 'Northern Europe', [52.3, -3.7]),
  flagOnly('GB-NIR', 'Northern Ireland', 'Home nation', 'Europe', 'Northern Europe', [54.6, -6.7]),
  flagOnly('ES-CT', 'Catalonia', 'Region', 'Europe', 'Southern Europe', [41.8, 1.5], ['Catalunya']),
  flagOnly('ES-PV', 'Basque Country', 'Region', 'Europe', 'Southern Europe', [43, -2.6], ['Euskadi', 'Basque']),
  flagOnly('ES-GA', 'Galicia', 'Region', 'Europe', 'Southern Europe', [42.8, -8], ['Galiza']),
  flagOnly('IC', 'Canary Islands', 'Region', 'Africa', 'Northern Africa', [28.3, -15.6], ['Canaries']),
  flagOnly('SH-HL', 'Saint Helena', 'Territory', 'Africa', 'Western Africa', [-15.95, -5.72]),
  flagOnly('SH-AC', 'Ascension Island', 'Territory', 'Africa', 'Western Africa', [-7.95, -14.36], ['Ascension']),
  flagOnly('SH-TA', 'Tristan da Cunha', 'Territory', 'Africa', 'Western Africa', [-37.1, -12.28]),
  flagOnly('AQ', 'Antarctica', 'Continent', 'Antarctic', '', [-80, 0]),
  flagOnly('EU', 'European Union', 'Organisation', 'Europe', 'Western Europe', [50.85, 4.35], ['EU']),
  flagOnly('UN', 'United Nations', 'Organisation', 'Americas', 'North America', [40.75, -73.97], ['UN']),
]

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
export type CountryFeature = Feature<Polygon | MultiPolygon, { ccn3: string; name: string; color: number; off: boolean }>

/** Map fill for a country left out of the game (see LEFT_OUT). */
export const OFF_COLOR = '#A39B8E'

/** Map fill colours. Neighbouring countries never share one, so every border is easy to see.
    Poster inks on a sea-blue map. The strong olive green is kept for the correct-answer reveal. */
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
        properties: { ccn3: String(f.id ?? ''), name: f.properties.name, color: colors[i], off: LEFT_OUT_CCN3.has(String(f.id ?? '')) },
      }))
    },
  )
  return worldPromise
}

/** Rings that cross 180 degrees (Russia, Fiji...) would draw a band across the map. Shift their western half east. */
function unwrapAntimeridian(g: Polygon | MultiPolygon): Polygon | MultiPolygon {
  const fixRing = (ring: number[][]) => {
    const lngs = ring.map((p) => p[0])
    if (Math.max(...lngs) - Math.min(...lngs) <= 180) return ring
    return ring.map(([lng, lat]) => [lng < 0 ? lng + 360 : lng, lat])
  }
  if (g.type === 'Polygon') return { ...g, coordinates: g.coordinates.map(fixRing) }
  return { ...g, coordinates: g.coordinates.map((poly) => poly.map(fixRing)) }
}
/** Greedy graph colouring: busiest countries first. Each takes, from the colours none of its
    neighbours has, the one used least so far, so all colours appear about equally often. */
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