/* "Guess the car": famous Formula 1 cars and road cars.
   Photos come from each car's Wikipedia article at play time (Wikipedia's API allows this),
   and only free photos from Wikimedia Commons are used, credited with a link to the photo's page. */

export type CarInfo = {
  id: string
  /** English Wikipedia article title */
  title: string
  /** the answer as shown */
  name: string
  kind: 'f1' | 'road'
  /** maker's home country, for the flag on the timing sheet */
  cca2: string
  /** other accepted typed answers */
  aliases: string[]
  /** well known enough for Beginner */
  easy?: boolean
}

export const CARS: CarInfo[] = [
  // Formula 1 cars
  { id: 'lotus-49', title: 'Lotus 49', name: 'Lotus 49', kind: 'f1', cca2: 'GB', aliases: ['49'] },
  { id: 'lotus-72', title: 'Lotus 72', name: 'Lotus 72', kind: 'f1', cca2: 'GB', aliases: ['72'] },
  { id: 'lotus-79', title: 'Lotus 79', name: 'Lotus 79', kind: 'f1', cca2: 'GB', aliases: ['79'] },
  { id: 'mclaren-m23', title: 'McLaren M23', name: 'McLaren M23', kind: 'f1', cca2: 'GB', aliases: ['M23'] },
  { id: 'mclaren-mp44', title: 'McLaren MP4/4', name: 'McLaren MP4/4', kind: 'f1', cca2: 'GB', aliases: ['MP4/4', 'MP4-4', 'MP44'], easy: true },
  { id: 'ferrari-312t', title: 'Ferrari 312T', name: 'Ferrari 312T', kind: 'f1', cca2: 'IT', aliases: ['312T'] },
  { id: 'ferrari-f2004', title: 'Ferrari F2004', name: 'Ferrari F2004', kind: 'f1', cca2: 'IT', aliases: ['F2004'], easy: true },
  { id: 'williams-fw14', title: 'Williams FW14', name: 'Williams FW14', kind: 'f1', cca2: 'GB', aliases: ['FW14', 'FW14B'] },
  { id: 'brabham-bt46', title: 'Brabham BT46', name: 'Brabham BT46', kind: 'f1', cca2: 'GB', aliases: ['BT46', 'BT46B', 'fan car'] },
  { id: 'tyrrell-p34', title: 'Tyrrell P34', name: 'Tyrrell P34', kind: 'f1', cca2: 'GB', aliases: ['P34', 'six wheeler'], easy: true },
  { id: 'cooper-t51', title: 'Cooper T51', name: 'Cooper T51', kind: 'f1', cca2: 'GB', aliases: ['T51'] },
  { id: 'mercedes-w196', title: 'Mercedes-Benz W196', name: 'Mercedes-Benz W196', kind: 'f1', cca2: 'DE', aliases: ['W196', 'Mercedes W196'] },
  { id: 'brawn-bgp001', title: 'Brawn BGP 001', name: 'Brawn BGP 001', kind: 'f1', cca2: 'GB', aliases: ['BGP 001', 'BGP001', 'Brawn'] },
  { id: 'redbull-rb9', title: 'Red Bull RB9', name: 'Red Bull RB9', kind: 'f1', cca2: 'AT', aliases: ['RB9'] },
  { id: 'redbull-rb19', title: 'Red Bull RB19', name: 'Red Bull RB19', kind: 'f1', cca2: 'AT', aliases: ['RB19'], easy: true },
  { id: 'mercedes-w11', title: 'Mercedes-AMG F1 W11 EQ Performance', name: 'Mercedes W11', kind: 'f1', cca2: 'DE', aliases: ['W11', 'Mercedes-AMG W11', 'W11 EQ Performance'] },
  // road and sports cars
  { id: 'ferrari-f40', title: 'Ferrari F40', name: 'Ferrari F40', kind: 'road', cca2: 'IT', aliases: ['F40'], easy: true },
  { id: 'ferrari-250gto', title: 'Ferrari 250 GTO', name: 'Ferrari 250 GTO', kind: 'road', cca2: 'IT', aliases: ['250 GTO'] },
  { id: 'lambo-countach', title: 'Lamborghini Countach', name: 'Lamborghini Countach', kind: 'road', cca2: 'IT', aliases: ['Countach'], easy: true },
  { id: 'lambo-miura', title: 'Lamborghini Miura', name: 'Lamborghini Miura', kind: 'road', cca2: 'IT', aliases: ['Miura'] },
  { id: 'porsche-911', title: 'Porsche 911', name: 'Porsche 911', kind: 'road', cca2: 'DE', aliases: ['911'], easy: true },
  { id: 'porsche-917', title: 'Porsche 917', name: 'Porsche 917', kind: 'road', cca2: 'DE', aliases: ['917'] },
  { id: 'ford-gt40', title: 'Ford GT40', name: 'Ford GT40', kind: 'road', cca2: 'US', aliases: ['GT40'], easy: true },
  { id: 'jaguar-etype', title: 'Jaguar E-Type', name: 'Jaguar E-Type', kind: 'road', cca2: 'GB', aliases: ['E-Type', 'E Type', 'XKE'], easy: true },
  { id: 'mercedes-300sl', title: 'Mercedes-Benz 300 SL', name: 'Mercedes-Benz 300 SL', kind: 'road', cca2: 'DE', aliases: ['300 SL', '300SL', 'Gullwing'] },
  { id: 'mclaren-f1', title: 'McLaren F1', name: 'McLaren F1', kind: 'road', cca2: 'GB', aliases: [] },
  { id: 'bugatti-veyron', title: 'Bugatti Veyron', name: 'Bugatti Veyron', kind: 'road', cca2: 'FR', aliases: ['Veyron'], easy: true },
  { id: 'aston-db5', title: 'Aston Martin DB5', name: 'Aston Martin DB5', kind: 'road', cca2: 'GB', aliases: ['DB5'], easy: true },
  { id: 'nissan-gtr', title: 'Nissan GT-R', name: 'Nissan GT-R', kind: 'road', cca2: 'JP', aliases: ['GT-R', 'GTR'], easy: true },
  { id: 'toyota-2000gt', title: 'Toyota 2000GT', name: 'Toyota 2000GT', kind: 'road', cca2: 'JP', aliases: ['2000GT', '2000 GT'] },
  { id: 'mazda-mx5', title: 'Mazda MX-5', name: 'Mazda MX-5', kind: 'road', cca2: 'JP', aliases: ['MX-5', 'MX5', 'Miata'], easy: true },
  { id: 'vw-beetle', title: 'Volkswagen Beetle', name: 'Volkswagen Beetle', kind: 'road', cca2: 'DE', aliases: ['Beetle', 'VW Beetle'], easy: true },
  { id: 'mini', title: 'Mini', name: 'Mini', kind: 'road', cca2: 'GB', aliases: ['Austin Mini', 'Morris Mini', 'Mini Cooper'], easy: true },
  { id: 'lancia-stratos', title: 'Lancia Stratos', name: 'Lancia Stratos', kind: 'road', cca2: 'IT', aliases: ['Stratos'] },
  { id: 'audi-quattro', title: 'Audi Quattro', name: 'Audi Quattro', kind: 'road', cca2: 'DE', aliases: ['Quattro', 'Ur-Quattro'] },
  { id: 'honda-nsx', title: 'Honda NSX', name: 'Honda NSX', kind: 'road', cca2: 'JP', aliases: ['NSX', 'Acura NSX'] },
  { id: 'detomaso-pantera', title: 'De Tomaso Pantera', name: 'De Tomaso Pantera', kind: 'road', cca2: 'IT', aliases: ['Pantera'] },
  { id: 'lotus-esprit', title: 'Lotus Esprit', name: 'Lotus Esprit', kind: 'road', cca2: 'GB', aliases: ['Esprit'] },
]

/* ---------- which cars: road, F1 or both ---------- */

export type CarSet = 'road' | 'f1' | 'mix'
export const CAR_SETS: { id: CarSet; title: string }[] = [
  { id: 'road', title: 'Road cars' },
  { id: 'f1', title: 'F1 cars' },
  { id: 'mix', title: 'Mix' },
]
const isCarSet = (v: unknown): v is CarSet => v === 'road' || v === 'f1' || v === 'mix'
export function savedCarSet(): CarSet {
  try {
    const v = localStorage.getItem('apex:carset')
    return isCarSet(v) ? v : 'mix'
  } catch {
    return 'mix'
  }
}
export function saveCarSet(c: CarSet) {
  try {
    localStorage.setItem('apex:carset', c)
  } catch {
    /* ignore */
  }
}

/** The cars a lap can use. On Beginner it keeps to the best-known ones, when there are enough of them for a full lap. */
export function carPool(set: CarSet, beginner: boolean, needed: number) {
  const inSet = CARS.filter((c) => set === 'mix' || c.kind === set)
  const easy = inSet.filter((c) => c.easy)
  return beginner && easy.length >= needed ? easy : inSet
}

/* ---------- photos ---------- */

export type CarPhoto = { src: string; credit: string }
const photoCache = new Map<string, Promise<CarPhoto | null>>()

/** Each car's photo is kept on Cloudinary (apex-atlas/cars/<id>). It is a free photo from
    Wikimedia Commons, and this is its file name there, for the credit link. */
const COMMONS_FILE: Record<string, string> = {
  'lotus-49': "HillGraham19690801Lotus-Nordkehre.jpg",
  'lotus-72': "1971_Emerson_Fittipaldi,_Lotus_72_(kl).JPG",
  'lotus-79': "Ronnie_Peterson_-_Lotus_79_at_Druids_at_the_1978_British_Grand_Prix_(50050520537).jpg",
  'mclaren-m23': "Emerson_Fittipaldi_McLaren_M23_1974_Britain.jpg",
  'mclaren-mp44': "McLaren_MP4-4_front-right_Honda_Collection_Hall.jpg",
  'ferrari-312t': "LaudaNiki19760731Ferrari312T2.jpg",
  'ferrari-f2004': "Michael_Schumacher_Ferrari_2004.jpg",
  'williams-fw14': "Williams_FW14B.jpg",
  'brabham-bt46': "2001_Goodwood_Festival_of_Speed_Brabham_BT46B_Fan_car.jpg",
  'tyrrell-p34': "Rétromobile_2017_-_Tyrrell_P34_-_1977_-_002.jpg",
  'cooper-t51': "Cooper_T51_Rob_Walker_Donington.jpg",
  'mercedes-w196': "KlingK-MB-W196-1976.jpg",
  'brawn-bgp001': "Button_Spain_2009.jpg",
  'redbull-rb9': "Sebastian_Vettel_2013_Malaysia_FP1.jpg",
  'redbull-rb19': "FIA_F1_Austria_2023_Nr._1_(1).jpg",
  'mercedes-w11': "Lewis_Hamilton_2020_Tuscan_Grand_Prix_-_race_day_(cropped).jpg",
  'ferrari-f40': "F40_Ferrari_20090509.jpg",
  'ferrari-250gto': "1962_Ferrari_250_GTO_SP25.jpg",
  'lambo-countach': "Lamborghini_Countach_-_Flickr_-_exfordy_(2)_(cropped-2).jpg",
  'lambo-miura': "1971_Lamborghini_Miura_P400_SV.jpg",
  'porsche-911': "Porsche_911_No_1000000,_70_Years_Porsche_Sports_Car,_Berlin_(1X7A3888).jpg",
  'porsche-917': "1969_Porsche_917K_Red.jpg",
  'ford-gt40': "GT40_at_Goodwood.jpg",
  'jaguar-etype': "Jaguar_E-Type_Series_1_3.8_Litre_1961.jpg",
  'mercedes-300sl': "Fox_Classic_Car_Collection,_2008_(02).JPG",
  'mclaren-f1': "1996_McLaren_F1_Chassis_No_63_6.1_Front.jpg",
  'bugatti-veyron': "Bugatti_Veyron_16.4_–_Frontansicht_(1),_5._April_2012,_Düsseldorf.jpg",
  'aston-db5': "Aston_Martin_DB5_(Skyfall).jpg",
  'nissan-gtr': "2009-2010_Nissan_GT-R_(R35)_coupe_01.jpg",
  'toyota-2000gt': "TOYOTA_2000GT.jpg",
  'mazda-mx5': "Mazda_Roadster_(MX-5)_by_Negawa_Bridge_(cropped).jpg",
  'vw-beetle': "VW_Käfer_Baujahr_1966.jpg",
  'mini': "Morris_Mini-Minor_1959_(621_AOK).jpg",
  'lancia-stratos': "1974_Lancia_Stratos_Stradale_at_Greenwich_2021,_front_left.jpg",
  'audi-quattro': "1985_Audi_Quattro.jpg",
  'honda-nsx': "AcuraNSX-05-cropped.jpg",
  'detomaso-pantera': "1990_De_Tomaso_Pantera_GT5_S_LC23.jpg",
  'lotus-esprit': "1999_Lotus_Esprit_V8_type_918.jpg",
}

const CLD_CARS = 'https://res.cloudinary.com/nwq5sdgj/image/upload/f_auto,q_auto,w_960/apex-atlas/cars/'

async function loaded(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return src
}

/** The old way, kept as a backup: the lead photo of the car's Wikipedia article. */
async function wikipediaPhoto(car: CarInfo): Promise<CarPhoto | null> {
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(car.title.replace(/ /g, '_'))}`)
  if (!res.ok) return null
  const data = (await res.json()) as {
    originalimage?: { source: string; width: number }
    thumbnail?: { source: string }
  }
  const original = data.originalimage
  // only free photos from Wikimedia Commons; never local (possibly non-free) Wikipedia uploads
  if (!original || !original.source.includes('/wikipedia/commons/')) return null
  const width = Math.min(960, original.width)
  const src =
    data.thumbnail && original.width > width ? data.thumbnail.source.replace(/\/\d+px-/, `/${width}px-`) : original.source
  const file = decodeURIComponent(original.source.split('?')[0].split('/').pop() ?? '')
  return { src: await loaded(src), credit: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}` }
}

/** The car's photo from Cloudinary, sized for the screen and fully downloaded.
    If Cloudinary can't give it, the photo comes from Wikipedia instead. Null when neither works. */
export function carPhoto(car: CarInfo): Promise<CarPhoto | null> {
  let p = photoCache.get(car.id)
  if (!p) {
    p = (async () => {
      const file = COMMONS_FILE[car.id]
      if (file) {
        try {
          const src = await loaded(CLD_CARS + car.id)
          return { src, credit: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}` }
        } catch {
          /* fall through to Wikipedia */
        }
      }
      try {
        return await wikipediaPhoto(car)
      } catch {
        return null
      }
    })()
    p.then((v) => v === null && photoCache.delete(car.id)) // allow a retry later
    photoCache.set(car.id, p)
  }
  return p
}
/* ---------- typed answers (Hard) ---------- */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

/** True when a typed answer names the car: full name or a known short name,
    ignoring case, spaces and punctuation, and forgiving a small typo in longer names. */
export function typedMatches(input: string, car: CarInfo) {
  const t = norm(input)
  if (!t) return false
  return [car.name, ...car.aliases].some((a) => {
    const n = norm(a)
    if (t === n) return true
    // typos only count on longer names, and the numbers must match exactly,
    // so "Lotus 49" never passes for "Lotus 79" and "911" never for "917"
    const digits = (s: string) => s.replace(/\D/g, '')
    return n.length >= 6 && digits(t) === digits(n) && distance(t, n) <= (n.length >= 12 ? 2 : 1)
  })
}