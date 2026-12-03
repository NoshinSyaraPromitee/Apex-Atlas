import { useEffect, useMemo, useRef, useState } from 'react'
import type { Circuit } from '../lib/data'
import { pointAlong, projectTrack } from '../lib/geo'

export type Car = { id: string; color: string; label: string; progress: number; me?: boolean }

type Props = {
  circuit: Circuit
  cars?: Car[]
  demoLap?: number
  sectors?: number
  className?: string
}

export default function CircuitTrace({ circuit, cars = [], demoLap, sectors = 0, className = '' }: Props) {
  const { d, points } = useMemo(() => projectTrack(circuit.coords, 400, 30), [circuit])
  const [demoT, setDemoT] = useState(0)
  const raf = useRef(0)

  useEffect(() => {
    if (!demoLap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    const loop = (now: number) => {
      setDemoT(((now - start) / 1000 / demoLap) % 1)
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf.current)
  }, [demoLap])

  const all: Car[] = demoLap ? [{ id: 'demo', color: '#F2A23A', label: '', progress: demoT }, ...cars] : cars
  const startLine = points[0]

  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label={`Track map of ${circuit.name}`}>
      <path d={d} fill="none" stroke="#2A1D17" strokeWidth={20} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#F1E6CE" strokeWidth={11} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#D2421C" strokeWidth={11} strokeLinejoin="round" strokeDasharray="8 8" />
      {Array.from({ length: sectors }, (_, i) => {
        const [x, y] = pointAlong(points, (i + 1) / sectors)
        return <circle key={i} cx={x} cy={y} r={2.6} fill="#2A1D17" />
      })}
      <rect x={startLine[0] - 7} y={startLine[1] - 7} width={14} height={14} fill="url(#chq)" stroke="#2A1D17" strokeWidth={2} />
      <defs>
        <pattern id="chq" width="7" height="7" patternUnits="userSpaceOnUse">
          <rect width="7" height="7" fill="#F1E6CE" />
          <rect width="3.5" height="3.5" fill="#2A1D17" />
          <rect x="3.5" y="3.5" width="3.5" height="3.5" fill="#2A1D17" />
        </pattern>
      </defs>
      {all.map((c) => {
        const [x, y] = pointAlong(points, c.progress)
        return (
          <g key={c.id} style={{ transform: `translate(${x}px, ${y}px)`, transition: c.id === 'demo' ? 'none' : 'transform 700ms cubic-bezier(.2,.8,.2,1)' }}>
            <circle r={c.me ? 10 : 8} fill={c.color} stroke="#2A1D17" strokeWidth={3.5} />
            {c.label && (
              <text y={-14} textAnchor="middle" className="font-display" fontSize="16" fontWeight={900} fill="#2A1D17" stroke="#F1E6CE" strokeWidth={5} paintOrder="stroke">
                {c.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}