/* Grand Prix circuits that are no longer on the calendar and are missing from bacinger/f1-circuits,
   so there is no track outline to draw. The explorer still lists them, flies to them on the
   satellite map (the track is visible in the imagery) and shows these hand-checked details. */

export type HistoricCircuit = {
  id: string
  cca2: string
  name: string
  location: string
  grandPrix: string
  years: string
  races: number
  /** km, of the last layout used in Formula 1 */
  lengthKm: number
  direction: 'Clockwise' | 'Anti-clockwise'
  latlng: [number, number]
  facts: string[]
}

export const HISTORIC: HistoricCircuit[] = [
  {
    id: 'in-2011',
    cca2: 'IN',
    name: 'Buddh International Circuit',
    location: 'Greater Noida',
    grandPrix: 'Indian Grand Prix',
    years: '2011–2013',
    races: 3,
    lengthKm: 5.125,
    direction: 'Clockwise',
    latlng: [28.3487, 77.5331],
    facts: [
      'Sebastian Vettel won all three Indian Grands Prix, from 2011 to 2013.',
      'Vettel clinched his fourth world title here in 2013.',
      'The circuit was designed by Hermann Tilke.',
      'It shares its name with Gautama Buddha, as does the district it stands in.',
    ],
  },
  {
    id: 'kr-2010',
    cca2: 'KR',
    name: 'Korea International Circuit',
    location: 'Yeongam',
    grandPrix: 'Korean Grand Prix',
    years: '2010–2013',
    races: 4,
    lengthKm: 5.615,
    direction: 'Anti-clockwise',
    latlng: [34.7333, 126.417],
    facts: [
      'Fernando Alonso won the first Korean Grand Prix in 2010, a rain-soaked race that started behind the safety car.',
      'Sebastian Vettel won the other three, from 2011 to 2013.',
      'It is one of the few Formula 1 tracks that runs anti-clockwise.',
    ],
  },
  {
    id: 'se-1973',
    cca2: 'SE',
    name: 'Scandinavian Raceway',
    location: 'Anderstorp',
    grandPrix: 'Swedish Grand Prix',
    years: '1973–1978',
    races: 6,
    lengthKm: 4.018,
    direction: 'Clockwise',
    latlng: [57.2653, 13.6042],
    facts: [
      'Its long back straight doubled as a runway for light aircraft.',
      'Jody Scheckter won here in 1976 in the six-wheeled Tyrrell P34, the only win ever for a six-wheeled Formula 1 car.',
      'Niki Lauda won the 1978 race in the Brabham "fan car", which was withdrawn straight afterwards.',
    ],
  },
]

/** Facts for a historic circuit: the hand-checked ones plus a few from the details above, shuffled. */
export function historicFacts(h: HistoricCircuit): string[] {
  const facts = [
    ...h.facts,
    `It hosted the ${h.grandPrix} ${h.races} times, between ${h.years.replace("–", " and ")}.`,
    `Under today's rule of just over 305 km, a Grand Prix here would be ${Math.ceil(305 / h.lengthKm)} laps.`,
  ]
  for (let i = facts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[facts[i], facts[j]] = [facts[j], facts[i]]
  }
  return facts
}