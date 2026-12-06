// Builds slim data files for the app. Runs automatically after `npm install`.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises'

const all = JSON.parse(await readFile(new URL('../node_modules/world-countries/countries.json', import.meta.url), 'utf8'))

// Other names accepted when players type answers on Hard (the data's own spellings are added too)
const MORE_NAMES = { KR: ['Korea'], CV: ['Cabo Verde'], TR: ['Turkey'], US: ['America', 'US'], GB: ['Britain'], CZ: ['Czech Republic'], EH: ['Sahrawi Republic'] }
const MORE_CAPITALS = { BO: ['La Paz'], US: ['Washington'], LK: ['Sri Jayawardenepura Kotte', 'Kotte'], SZ: ['Mbabane'], EH: ['Laayoune'] }
// a spelling players could type on an English keyboard: Latin letters only, no "Korea, Republic of" style
const typeable = (s) => {
  const plain = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return plain.length >= 2 && plain.length <= 40 && !plain.includes(',') && /^[A-Za-z0-9 .'()-]+$/.test(plain)
}
const slim = all
  .filter((c) => c.cca2 !== 'AQ')
  .map((c) => {
    const alt = [
      ...new Set([
        ...[c.name.official, ...(c.altSpellings ?? [])].filter((s) => typeable(s) && s !== c.name.common && s !== c.cca2),
        ...(MORE_NAMES[c.cca2] ?? []),
      ]),
    ]
    return {
      cca2: c.cca2,
      ccn3: c.ccn3,
      name: c.name.common,
      alt,
      capital: c.capital?.[0] ?? '',
      capitals: [...(c.capital ?? []), ...(MORE_CAPITALS[c.cca2] ?? [])],
      region: c.region,
      subregion: c.subregion,
      independent: !!c.independent,
      latlng: c.latlng,
      area: c.area,
    }
  })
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