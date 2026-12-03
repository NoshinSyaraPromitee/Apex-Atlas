import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { loadWorld, byCcn3, MAP_COLORS, type Country } from '../lib/data'
import LightsLoader from './LightsLoader'

const WORLD: L.LatLngBoundsExpression = [
  [-50, -165],
  [72, 175],
]

type Props = {
  target: Country
  locked: boolean
  onPick: (picked: Country | null, latlng: [number, number]) => void
}

export default function PinMap({ target, locked, onPick }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.GeoJSON | null>(null)
  const pickRef = useRef(onPick)
  const lockedRef = useRef(locked)
  pickRef.current = onPick
  lockedRef.current = locked
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadWorld().then((features) => {
      if (cancelled || !el.current) return
      const m = L.map(el.current, {
        worldCopyJump: true,
        minZoom: 1,
        maxZoom: 7,
        zoomSnap: 0.5,
        attributionControl: false,
      }).fitBounds(WORLD)
      layer.current = L.geoJSON(features, {
        style: (f) => ({
          color: '#2A1D17',
          weight: 0.8,
          fillColor: MAP_COLORS[f?.properties?.color ?? 0],
          fillOpacity: 0.88,
        }),
        onEachFeature: (f, lyr) => {
          lyr.on('click', (e: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(e)
            if (lockedRef.current) return
            const c = byCcn3.get(String(f.properties?.ccn3)) ?? null
            pickRef.current(c, [e.latlng.lat, e.latlng.lng])
          })
          lyr.on('mouseover', () => {
            if (lockedRef.current) return
            ;(lyr as L.Path).setStyle({ fillOpacity: 1, color: '#F1E6CE', weight: 2.5 })
            ;(lyr as L.Path).bringToFront()
          })
          lyr.on('mouseout', () => layer.current?.resetStyle(lyr as L.Path))
        },
      }).addTo(m)
      m.on('click', (e: L.LeafletMouseEvent) => {
        if (!lockedRef.current) pickRef.current(null, [e.latlng.lat, e.latlng.lng])
      })
      map.current = m
      setReady(true)
    })
    return () => {
      cancelled = true
      map.current?.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const g = layer.current
    if (!g) return
    g.resetStyle()
    if (!locked) {
      map.current?.fitBounds(WORLD)
      return
    }
    g.eachLayer((lyr) => {
      const f = (lyr as L.GeoJSON).feature as GeoJSON.Feature | undefined
      if (f?.properties?.ccn3 === target.ccn3) {
        ;(lyr as L.Path).setStyle({ fillColor: '#56702F', fillOpacity: 1, color: '#F1E6CE', weight: 3 })
        ;(lyr as L.Path).bringToFront()
        map.current?.flyToBounds((lyr as L.Polygon).getBounds(), { maxZoom: 4, duration: 0.8 })
      }
    })
  }, [locked, target, ready])

  return (
    <div className="relative h-full min-h-[280px] w-full overflow-hidden">
      {!ready && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-[#3F6E86]">
          <LightsLoader label="Loading the world map" />
        </div>
      )}
      <div ref={el} className="h-full w-full" style={{ background: "#3F6E86" }} />
    </div>
  )
}