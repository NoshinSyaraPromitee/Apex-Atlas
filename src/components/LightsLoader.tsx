import { useEffect, useState } from 'react'

/** Five-light start gantry. Lights fill one by one while loading, then loop. */
export default function LightsLoader({ label = 'Warming up the tyres' }: { label?: string }) {
  const [lit, setLit] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setLit((n) => (n + 1) % 7), 320)
    return () => clearInterval(id)
  }, [])
  const on = Math.min(lit, 5)
  return (
    <div role="status" aria-live="polite" className="flex min-h-[50vh] flex-col items-center justify-center gap-6 p-8">
      <div className="flex gap-2 rounded-md bg-[#15191f] p-3 shadow-[inset_0_0_0_2px_#2c323c]">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded bg-[#0f1216] p-1.5">
            {[0, 1].map((r) => (
              <span
                key={r}
                className="block size-5 rounded-full transition-[background,box-shadow] duration-150 sm:size-7"
                style={{
                  background: i < on ? '#E5322D' : '#2b1414',
                  boxShadow: i < on ? '0 0 14px 2px rgba(229,50,45,.7)' : 'none',
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="font-display text-xl font-semibold tracking-wide text-dust">{label}...</p>
    </div>
  )
}

/** Inline spinner-sized variant for buttons. */
export function MiniLights() {
  return (
    <span aria-hidden className="inline-flex gap-1 align-middle">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-2 animate-pulse rounded-full bg-kerb"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </span>
  )
}