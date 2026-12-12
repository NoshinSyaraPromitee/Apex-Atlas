import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { AnimatePresence, motion } from 'framer-motion'
import LightsLoader from '../components/LightsLoader'
import CircuitTrace from '../components/CircuitTrace'
import { BackLink, ErrorFlag, Flag, TopBar, useCircuits } from '../components/ui'
import { byCca2, byCcn3, loadWorld, MAP_COLORS, OFF_COLOR, type Circuit, type Country } from '../lib/data'
import { distanceKm, pointAlong } from '../lib/geo'
import { sfx } from '../lib/sound'
import { factsFor } from '../lib/trackFacts'
import { HISTORIC, historicFacts, type HistoricCircuit } from '../lib/historicCircuits'

type Selection = { country: Country; circuits: Circuit[]; historic: HistoricCircuit[]; nearest?: { circuit: Circuit; km: number } }

const centre = (c: Circuit): [number, number] => {
  const lat = c.coords.reduce((s, p) => s + p[1], 0) / c.coords.length
  const lng = c.coords.reduce((s, p) => s + p[0], 0) / c.coords.length
  return [lat, lng]
}

export default function Explore() {
  const { circuits, error } = useCircuits()
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const trackLayer = useRef<L.LayerGroup | null>(null)
  const raf = useRef(0)
  const [mapReady, setMapReady] = useState(false)
  const [sel, setSel] = useState<Selection | null>(null)
  const [active, setActive] = useState<Circuit | null>(null)
  const [activeOld, setActiveOld] = useState<HistoricCircuit | null>(null)
  const [folded, setFolded] = useState(false)

  const circuitCountries = useMemo(() => new Set([...(circuits ?? []).map((c) => c.cca2), ...HISTORIC.map((h) => h.cca2)]), [circuits])

  /* build the map once circuits are known */
  useEffect(() => {
    if (!circuits || !el.current) return
    let cancelled = false
    const m = L.map(el.current, { worldCopyJump: true, minZoom: 2, zoomControl: false }).setView([30, 10], 2)
    L.control.zoom({ position: 'topright' }).addTo(m)
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
    }).addTo(m)
    // on phones the bottom sheet covers the bottom corners, so the map credit moves to the top
    if (window.matchMedia('(max-width: 639px)').matches) m.attributionControl.setPosition('topleft')
    map.current = m
    loadWorld().then((features) => {
      if (cancelled) return
      const countries = L.geoJSON(features, {
        style: (f) => {
          // a country left out of the game: plain grey, and a tap on it does nothing
          if (f?.properties?.off) return { color: '#2A1D17', weight: 0.7, fillColor: OFF_COLOR, fillOpacity: 0.85 }
          const c = byCcn3.get(String(f?.properties?.ccn3))
          const has = c && circuitCountries.has(c.cca2)
          const fill = MAP_COLORS[f?.properties?.color ?? 0]
          return has
            ? { color: '#D2421C', weight: 3, fillColor: fill, fillOpacity: 0.8 }
            : { color: '#2A1D17', weight: 0.7, fillColor: fill, fillOpacity: 0.5 }
        },
        onEachFeature: (f, lyr) =>
          lyr.on('click', () => {
            const c = byCcn3.get(String(f.properties?.ccn3))
            if (c) choose(c)
          }),
      }).addTo(m)
      // fade country fills away when zoomed in, so the satellite view of the track shows through
      const fade = () => {
        const close = m.getZoom() >= 7
        countries.eachLayer((l) => {
          const p = l as L.Path
          p.setStyle(close ? { fillOpacity: 0, opacity: 0 } : {})
          if (!close) countries.resetStyle(p)
        })
      }
      m.on('zoomend', fade)

      // a pin on every circuit, so tiny countries (Monaco, Singapore, Bahrain...) can be tapped too.
      // Red pins have a track map; orange pins are former Grand Prix circuits.
      const pins = L.layerGroup().addTo(m)
      const pin = (latlng: [number, number], fill: string, label: string, cca2: string, id: string) =>
        L.circleMarker(latlng, { radius: 7, color: '#F1E6CE', weight: 2.5, fillColor: fill, fillOpacity: 1, className: 'circuit-pin' })
          .bindTooltip(label, { direction: 'top', offset: [0, -6] })
          .on('click', (e) => {
            L.DomEvent.stopPropagation(e)
            const country = byCca2.get(cca2)
            if (country) choose(country, id)
          })
          .addTo(pins)
      circuits.forEach((c) => pin(centre(c), '#D2421C', `${c.name}, ${c.location}`, c.cca2, c.id))
      HISTORIC.forEach((h) => pin(h.latlng, '#F2A23A', `${h.name} (former), ${h.location}`, h.cca2, h.id))
      // pins step aside once you are close enough to see the track itself
      const pinsByZoom = () => (m.getZoom() >= 11 ? pins.remove() : pins.addTo(m))
      m.on('zoomend', pinsByZoom)
      setMapReady(true)
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(raf.current)
      m.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [circuits])

  function choose(country: Country, pick?: string) {
    if (!circuits) return
    const here = circuits.filter((c) => c.cca2 === country.cca2)
    const old = HISTORIC.filter((h) => h.cca2 === country.cca2)
    if (here.length || old.length) {
      setSel({ country, circuits: here, historic: old })
      const pickedOld = old.find((h) => h.id === pick)
      const picked = here.find((c) => c.id === pick)
      if (pickedOld) showOld(pickedOld)
      else if (picked) show(picked)
      else if (here.length) show(here[0])
      else showOld(old[0])
      return
    }
    const nearest = circuits
      .map((c) => ({ circuit: c, km: Math.round(distanceKm(country.latlng, centre(c))) }))
      .sort((a, b) => a.km - b.km)[0]
    setSel({ country, circuits: [], historic: [], nearest })
    setActive(null)
    setActiveOld(null)
    clearTrack()
    map.current?.flyTo(country.latlng, 4, { duration: 1 })
  }

  // keep the track clear of the details panel: beside it on desktop, above the bottom sheet on phones
  const flyPadding = () => {
    const phone = window.matchMedia('(max-width: 639px)').matches
    return {
      paddingTopLeft: (phone ? [24, 24] : [450, 40]) as L.PointTuple,
      paddingBottomRight: (phone ? [24, Math.round(window.innerHeight * 0.58)] : [60, 40]) as L.PointTuple,
    }
  }

  /** A former circuit with no outline in the data: fly to it so the satellite view shows the real track. */
  function showOld(h: HistoricCircuit) {
    const m = map.current
    if (!m) return
    clearTrack()
    setActive(null)
    setActiveOld(h)
    setFolded(false)
    sfx.rev()
    const [lat, lng] = h.latlng
    trackLayer.current = L.layerGroup([
      L.circleMarker(h.latlng, { radius: 14, color: '#F2A23A', weight: 4, fill: false }),
    ]).addTo(m)
    m.flyToBounds(
      L.latLngBounds([lat - 0.009, lng - 0.012], [lat + 0.009, lng + 0.012]),
      { ...flyPadding(), duration: 1.4, maxZoom: 16 },
    )
  }

  function clearTrack() {
    cancelAnimationFrame(raf.current)
    trackLayer.current?.remove()
    trackLayer.current = null
  }

  function show(c: Circuit) {
    const m = map.current
    if (!m) return
    clearTrack()
    setActive(c)
    setActiveOld(null)
    setFolded(false)
    sfx.rev()
    const latlngs = c.coords.map(([lng, lat]) => [lat, lng] as [number, number])
    const g = L.layerGroup([
      L.polyline(latlngs, { color: '#2A1D17', weight: 13 }),
      L.polyline(latlngs, { color: '#F1E6CE', weight: 8 }),
      L.polyline(latlngs, { color: '#D2421C', weight: 8, dashArray: '8 8' }),
    ]).addTo(m)
    const car = L.circleMarker(latlngs[0], { radius: 9, color: '#2A1D17', weight: 3, fillColor: '#F2A23A', fillOpacity: 1 }).addTo(g)
    trackLayer.current = g
    m.flyToBounds(L.latLngBounds(latlngs), { ...flyPadding(), duration: 1.4, maxZoom: 16 })
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now()
      const lapSec = 14
      const loop = (now: number) => {
        const [lat, lng] = pointAlong(latlngs, ((now - start) / 1000 / lapSec) % 1)
        car.setLatLng([lat, lng])
        raf.current = requestAnimationFrame(loop)
      }
      raf.current = requestAnimationFrame(loop)
    }
  }

  if (error) return <><TopBar title="Track explorer" /><ErrorFlag message={error} /></>

  return (
    <div className="flex h-dvh flex-col">
      <TopBar title="Track explorer" />
      <div className="relative flex-1">
        {(!circuits || !mapReady) && (
          <div className="absolute inset-0 z-[500] grid place-items-center bg-asphalt">
            <LightsLoader label="Charting the world's circuits" />
          </div>
        )}
        <div ref={el} className="absolute inset-0" />
        <div className="sheet absolute left-3 top-8 z-[600] px-3">
          <BackLink />
        </div>
        {mapReady && !sel && (
          <p className="sheet pointer-events-none absolute left-1/2 top-20 z-[600] lg:top-4 w-max max-w-[90%] -translate-x-1/2 px-4 py-2 text-center font-medium">
            Tap a country or a pin. Red borders and pins mark Grand Prix hosts; orange pins are former circuits.
          </p>
        )}
        <AnimatePresence>
          {sel && (
            <motion.aside
              key={sel.country.cca2}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="sheet absolute inset-x-0 bottom-0 z-[700] flex max-h-[62dvh] flex-col sm:inset-x-auto sm:bottom-auto sm:left-4 sm:top-4 sm:max-h-[calc(100%-2rem)] sm:w-[400px]"
            >
              {/* drag-handle look on phones; tap the header to fold the panel away from the map */}
              <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-line sm:hidden" aria-hidden />
              <div className="flex items-center gap-3 px-4 pb-2 pt-2 sm:pt-4">
                <div className="w-10 shrink-0 sm:w-12">
                  <Flag cca2={sel.country.cca2} />
                </div>
                <h2 className="display min-w-0 flex-1 truncate text-3xl sm:text-4xl">{sel.country.name}</h2>
                <button
                  onClick={() => setFolded((f) => !f)}
                  className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink hover:bg-ink hover:text-cream sm:hidden"
                  aria-expanded={!folded}
                  aria-label={folded ? 'Show circuit details' : 'Hide circuit details'}
                >
                  <svg viewBox="0 0 24 24" className={`size-5 transition-transform ${folded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden>
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
                <button onClick={() => { setSel(null); setActive(null); setActiveOld(null); clearTrack() }} className="grid size-11 shrink-0 place-items-center text-3xl text-dust hover:text-chalk" aria-label="Close panel">
                  &times;
                </button>
              </div>

              <div className={`min-h-0 flex-1 overflow-y-auto px-4 pb-4 ${folded ? 'max-sm:hidden' : ''}`}>
                {sel.circuits.length + sel.historic.length > 1 && (
                  <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Circuits in this country">
                    {sel.circuits.map((c) => (
                      <button
                        key={c.id}
                        role="tab"
                        aria-selected={active?.id === c.id}
                        onClick={() => show(c)}
                        className={`min-h-10 rounded-full border-2 border-ink px-3 text-sm font-bold ${active?.id === c.id ? 'bg-ink text-cream hover:bg-[#3a2a21]' : 'hover:bg-sun'}`}
                      >
                        {c.location}
                      </button>
                    ))}
                    {sel.historic.map((h) => (
                      <button
                        key={h.id}
                        role="tab"
                        aria-selected={activeOld?.id === h.id}
                        onClick={() => showOld(h)}
                        className={`min-h-10 rounded-full border-2 border-dashed border-ink px-3 text-sm font-bold ${activeOld?.id === h.id ? 'bg-ink text-cream hover:bg-[#3a2a21]' : 'hover:bg-sun'}`}
                      >
                        {h.location} (former)
                      </button>
                    ))}
                  </div>
                )}
                {activeOld && (
                  <div>
                    <p className="inline-block rounded-md bg-sun px-2.5 py-0.5 text-xs font-bold text-ink">Former Grand Prix circuit</p>
                    <p className="display mt-2 text-xl leading-tight sm:text-2xl">{activeOld.name}</p>
                    <p className="text-dust">
                      {activeOld.location}. {activeOld.grandPrix}, {activeOld.years}.
                    </p>
                    <TrackFact key={activeOld.id} make={() => historicFacts(activeOld)} />
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 min-[420px]:grid-cols-4 sm:grid-cols-2">
                      <Stat label="Lap length" value={`${activeOld.lengthKm.toFixed(3)} km`} />
                      <Stat label="Grands Prix" value={String(activeOld.races)} />
                      <Stat label="Years" value={activeOld.years} />
                      <Stat label="Direction" value={activeOld.direction} />
                    </dl>
                    <p className="mt-3 text-xs text-dust">No track outline in our data for this one. The satellite view shows the real circuit.</p>
                  </div>
                )}
                {active && circuits && (
                  <div>
                    <div className="flex items-center gap-3 sm:items-start sm:gap-4">
                      <CircuitTrace circuit={active} className="w-20 shrink-0 sm:w-28" />
                      <div className="min-w-0">
                        <p className="display text-xl leading-tight sm:text-2xl">{active.name}</p>
                        <p className="text-dust">{active.location}</p>
                      </div>
                    </div>
                    <TrackFact key={active.id} make={() => factsFor(active, circuits)} />
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 min-[420px]:grid-cols-4 sm:grid-cols-2">
                      <Stat label="Lap length" value={`${(active.length / 1000).toFixed(3)} km`} />
                      <Stat label="First Grand Prix" value={String(active.firstgp)} />
                      <Stat label="Opened" value={String(active.opened)} />
                      <Stat label="Altitude" value={`${active.altitude} m`} />
                    </dl>
                  </div>
                )}
                {!sel.circuits.length && !sel.historic.length && sel.nearest && (
                  <div>
                    <p className="text-dust">No Grand Prix circuit here yet. The nearest one is {sel.nearest.km.toLocaleString()} km away:</p>
                    <button
                      onClick={() => {
                        const c = byCca2.get(sel.nearest!.circuit.cca2)
                        if (c) {
                          setSel({ country: c, circuits: circuits!.filter((x) => x.cca2 === c.cca2), historic: HISTORIC.filter((h) => h.cca2 === c.cca2) })
                          show(sel.nearest!.circuit)
                        }
                      }}
                      className="mt-3 flex w-full items-center gap-3 border-2 border-ink p-3 text-left hover:bg-sun"
                    >
                      <CircuitTrace circuit={sel.nearest.circuit} className="w-14 shrink-0" />
                      <span>
                        <span className="block font-semibold">{sel.nearest.circuit.name}</span>
                        <span className="text-sm text-dust">Fly to this circuit</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-dust sm:text-sm">{label}</dt>
      <dd className="timing text-lg sm:text-2xl">{value}</dd>
    </div>
  )
}

/** One fact at a time. Changes every 9 seconds (paused while you hover or focus it) or on "Next fact".
    Each fact is shown once before any repeats, and a new round never opens with the one just seen. */
function TrackFact({ make }: { make: () => string[] }) {
  const [deck, setDeck] = useState(make)
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const next = () => {
    if (i + 1 < deck.length) return setI(i + 1)
    let fresh = make()
    if (fresh.length > 1 && fresh[0] === deck[i]) fresh = [...fresh.slice(1), fresh[0]]
    setDeck(fresh)
    setI(0)
  }

  useEffect(() => {
    if (paused || reduce || deck.length < 2) return
    const t = setTimeout(next, 9000)
    return () => clearTimeout(t)
  })

  return (
    <section
      aria-label="Track fact"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="mt-4 bg-ink p-3.5 text-cream sm:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-sm font-bold text-sun">
          Did you know? {i + 1}/{deck.length}
        </p>
        {deck.length > 1 && (
          <button onClick={next} className="min-h-9 rounded-full border-2 border-cream px-3 text-sm font-bold hover:bg-cream hover:text-ink">
            Next fact
          </button>
        )}
      </div>
      <AnimatePresence mode="wait">
        <motion.p
          key={deck[i]}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          aria-live="polite"
          className="mt-2 min-h-[3lh] text-base leading-snug sm:text-lg"
        >
          {deck[i]}
        </motion.p>
      </AnimatePresence>
    </section>
  )
}