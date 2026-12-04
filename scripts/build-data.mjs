// Builds slim data files for the app. Runs automatically after `npm install`.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises'

const all = JSON.parse(await readFile(new URL('../node_modules/world-countries/countries.json', import.meta.url), 'utf8'))
const slim = all
  .filter((c) => c.cca2 !== 'AQ')
  .map((c) => ({
    cca2: c.cca2,
    ccn3: c.ccn3,
    name: c.name.common,
    capital: c.capital?.[0] ?? '',
    region: c.region,
    subregion: c.subregion,
    independent: !!c.independent,
    latlng: c.latlng,
    area: c.area,
  }))
await mkdir(new URL('../src/data/', import.meta.url), { recursive: true })
await writeFile(new URL('../src/data/countries.json', import.meta.url), JSON.stringify(slim))
console.log(`countries.json: ${slim.length} countries and territories`)

const circuitsFile = new URL('../public/data/f1-circuits.geojson', import.meta.url)
try {
  await access(circuitsFile)
} catch {
  const res = await fetch('https://raw.githubusercontent.com/bacinger/f1-circuits/master/f1-circuits.geojson')
  if (!res.ok) throw new Error(`Circuit download failed: ${res.status}`)
  await mkdir(new URL('../public/data/', import.meta.url), { recursive: true })
  await writeFile(circuitsFile, await res.text())
  console.log('f1-circuits.geojson downloaded')
}

// copy only the flags we use, so each one loads on demand.
// The extra codes are the Hard-only flags with no country of their own (FLAG_ONLY in src/lib/data.ts).
const EXTRA_FLAGS = ['gb-eng', 'gb-sct', 'gb-wls', 'gb-nir', 'es-ct', 'es-pv', 'es-ga', 'ic', 'sh-hl', 'sh-ac', 'sh-ta', 'aq', 'eu', 'un']
const { copyFile } = await import('node:fs/promises')
await mkdir(new URL('../public/flags/', import.meta.url), { recursive: true })
const codes = [...slim.map((c) => c.cca2.toLowerCase()), ...EXTRA_FLAGS]
await Promise.all(
  codes.map((code) => {
    return copyFile(
      new URL(`../node_modules/flag-icons/flags/4x3/${code}.svg`, import.meta.url),
      new URL(`../public/flags/${code}.svg`, import.meta.url),
    )
  }),
)
console.log(`flags: ${codes.length} copied`)