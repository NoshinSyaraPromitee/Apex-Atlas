import type { Circuit } from './data'
import { distanceKm } from './geo'

/** Hand-checked facts, keyed by circuit id from f1-circuits.geojson. */
const CURATED: Record<string, string[]> = {
  'au-1953': ['The track runs around a lake in a public park. Most of it is ordinary road the rest of the year.'],
  'bh-2002': ['Bahrain hosted the first Formula 1 race in the Middle East in 2004.', 'The Bahrain Grand Prix became a night race in 2014, run under floodlights.'],
  'cn-2004': ['The layout is shaped like the Chinese character 上 (shang), the first part of the city name Shanghai.'],
  'es-1991': ['Teams have long used Barcelona for pre-season testing, so drivers know it better than almost any other track.'],
  'mc-1929': [
    'The race runs through the streets of Monte Carlo, past the casino and the harbour and through a tunnel.',
    'Monaco is the one race allowed to run short of the usual 305 km. It is about 260 km.',
  ],
  'ca-1978': [
    'The circuit is on Île Notre-Dame, an artificial island built for the Expo 67 world fair.',
    'The wall at the final chicane is known as the Wall of Champions, after several world champions crashed into it.',
  ],
  'fr-1969': ['Its run-off areas are painted with blue and red stripes instead of gravel.', 'The long Mistral Straight is named after the strong wind of southern France.'],
  'at-1969': ['The circuit has had three names: the Österreichring, the A1-Ring and now the Red Bull Ring.'],
  'gb-1948': [
    'Silverstone hosted the very first Formula 1 World Championship race, on 13 May 1950.',
    'It was built on a former Royal Air Force bomber airfield from the Second World War.',
  ],
  'de-1932': ['Hockenheim used to have long straights through the forest. They were cut out of the layout in 2002.'],
  'hu-1986': ['The 1986 Hungarian Grand Prix was the first Formula 1 race behind the Iron Curtain.'],
  'be-1925': ['The Eau Rouge and Raidillon corners climb steeply uphill and are among the most famous corners in racing.', 'Spa is known for weather that can be dry on one part of the lap and wet on another.'],
  'it-1922': [
    'Monza is nicknamed the Temple of Speed. Cars spend most of the lap at full throttle.',
    'Monza has hosted the Italian Grand Prix every year of the championship except 1980, when it moved to Imola.',
  ],
  'sg-2008': ['Singapore held the first night race in Formula 1 history in 2008.'],
  'ru-2014': ['The track was built around the park of the 2014 Winter Olympics.'],
  'jp-1962': ['Suzuka is a figure of eight: the track crosses over itself on a bridge.'],
  'us-2012': ['The first corner sits at the top of a steep climb, so cars brake uphill into it.'],
  'mx-1962': ['The circuit is named after the racing brothers Ricardo and Pedro Rodríguez.', 'The thin air at this altitude means less downforce and less engine cooling.'],
  'br-1940': ['Interlagos runs anti-clockwise, which is rare in Formula 1.', 'It is officially named after José Carlos Pace, a Brazilian Formula 1 driver.'],
  'ae-2009': ['A hotel straddles the track, so cars race underneath it.', 'The race starts in daylight and finishes under floodlights.'],
  'it-1953': ['The circuit is named after Enzo Ferrari and his son Dino.'],
  'de-1927': ['Formula 1 uses the modern GP circuit. The old Nordschleife next to it was nicknamed the Green Hell by Jackie Stewart.'],
  'pt-2008': ['Portimão is famous for its steep crests and drops, like a roller coaster.'],
  'it-1914': ['Mugello is owned by Ferrari. The 2020 Tuscan Grand Prix here was Ferrari’s 1,000th Grand Prix.'],
  'my-1999': ['Sepang was designed by Hermann Tilke, the architect behind many modern Formula 1 circuits.'],
  'tr-2005': ['Turn 8 is a long left-hander with four apexes, one of the most demanding corners in racing.'],
  'nl-1948': ['The track winds through sand dunes beside the North Sea and has steeply banked corners.'],
  'fr-1960': ['Magny-Cours hosted the French Grand Prix from 1991 to 2008.'],
  'pt-1972': ['Ayrton Senna won his first Formula 1 race here, in heavy rain, in 1985.'],
  'br-1977': ['The circuit was demolished to make room for the Olympic Park of the 2016 Rio Games.'],
  'sa-2021': ['Jeddah is one of the fastest street circuits ever raced in Formula 1.'],
  'us-2022': ['The track is laid out around the Hard Rock Stadium, home of the Miami Dolphins.'],
  'qa-2004': ['Losail was built for motorcycle racing. MotoGP raced here under floodlights from 2008.'],
  'es-2026': ['Madring is laid out around the IFEMA exhibition centre in Madrid, partly on public roads.'],
  'az-2016': ['A narrow, twisting section squeezes past the walls of Baku’s old city.', 'Baku’s first race, in 2016, was called the European Grand Prix.'],
  'us-2023': ['The track runs along the Las Vegas Strip, and the race is held at night.'],
  'us-1909': [
    'Formula 1 used a road course inside the famous oval, plus part of the oval itself, from 2000 to 2007.',
    'The Indianapolis 500 counted towards the Formula 1 World Championship from 1950 to 1960.',
  ],
  'ar-1952': ['The Argentine Grand Prix was last held here in 1998.'],
  'za-1961': ['Kyalami sits high on the Highveld plateau outside Johannesburg.'],
  'us-1956': ['Watkins Glen hosted the United States Grand Prix from 1961 to 1980.'],
}

const km = (m: number) => (m / 1000).toFixed(3)
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
const centre = (c: Circuit): [number, number] => [
  c.coords.reduce((s, p) => s + p[1], 0) / c.coords.length,
  c.coords.reduce((s, p) => s + p[0], 0) / c.coords.length,
]

/** Facts worked out from the circuit data itself, so they are always correct for the data shown. */
function dataFacts(c: Circuit, all: Circuit[]): string[] {
  const out: string[] = []
  const n = all.length

  const byLength = [...all].sort((a, b) => b.length - a.length)
  const lr = byLength.findIndex((x) => x.id === c.id) + 1
  if (lr === 1) out.push(`At ${km(c.length)} km, this is the longest of the ${n} circuits on the map.`)
  else if (lr === n) out.push(`At ${km(c.length)} km, this is the shortest of the ${n} circuits on the map.`)
  else out.push(`At ${km(c.length)} km, it is the ${ordinal(lr)} longest of the ${n} circuits on the map.`)

  if (c.id !== 'mc-1929') {
    const laps = Math.ceil(305000 / c.length)
    out.push(`A Grand Prix must run just over 305 km. Here that is ${laps} laps.`)
  }

  const byAlt = [...all].sort((a, b) => b.altitude - a.altitude)
  const ar = byAlt.findIndex((x) => x.id === c.id) + 1
  if (c.altitude < 0) out.push(`The track sits ${Math.abs(c.altitude)} m below sea level.`)
  else if (ar === 1) out.push(`At ${c.altitude.toLocaleString()} m above sea level, it is the highest circuit on the map.`)
  else if (ar <= 5) out.push(`At ${c.altitude.toLocaleString()} m above sea level, it is the ${ordinal(ar)} highest circuit on the map.`)
  else if (c.altitude <= 15) out.push(`The track is almost at sea level, just ${c.altitude} m up.`)

  const byFirst = [...all].sort((a, b) => a.firstgp - b.firstgp)
  const sameYear = all.filter((x) => x.firstgp === c.firstgp && x.id !== c.id)
  if (byFirst[0].firstgp === c.firstgp) out.push(`Its first Grand Prix was in ${c.firstgp}, the earliest of any circuit on the map.`)
  else if (byFirst[n - 1].firstgp === c.firstgp) out.push(`Its first Grand Prix was in ${c.firstgp}, the most recent debut on the map.`)
  else if (sameYear.length) out.push(`It joined the calendar in ${c.firstgp}, the same year as ${sameYear.map((x) => x.location).join(' and ')}.`)
  else out.push(`It joined the Formula 1 calendar in ${c.firstgp}.`)

  const here = centre(c)
  const nearest = all
    .filter((x) => x.id !== c.id)
    .map((x) => ({ x, d: Math.round(distanceKm(here, centre(x))) }))
    .sort((a, b) => a.d - b.d)[0]
  if (nearest) out.push(`The nearest other circuit is ${nearest.x.location}, ${nearest.d.toLocaleString()} km away.`)

  const sameCountry = all.filter((x) => x.cca2 === c.cca2 && x.id !== c.id)
  if (sameCountry.length === 1) out.push(`This country has one other circuit on the map: ${sameCountry[0].location}.`)
  else if (sameCountry.length > 1) out.push(`This country has ${sameCountry.length + 1} circuits on the map. The others are ${sameCountry.map((x) => x.location).join(', ')}.`)

  return out
}

/** Every fact for a circuit, shuffled so each visit starts with a different one. */
export function factsFor(c: Circuit, all: Circuit[]): string[] {
  const facts = [...(CURATED[c.id] ?? []), ...dataFacts(c, all)]
  for (let i = facts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[facts[i], facts[j]] = [facts[j], facts[i]]
  }
  return [...new Set(facts)]
}