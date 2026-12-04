import { useEffect, useState } from 'react'
import { Alignment, Fit, Layout, useRive } from '@rive-app/react-canvas'
import LightsLoader from './LightsLoader'

/** Loading screen with "Clean the Car" by JcToon (rive.app/@JcToon, CC BY 4.0), from public/car_wash.riv.
    The file's own listeners wash the car as the pointer passes over it, so players have something to do while they wait.
    The background matches the animation's own blue. If the file can't load, the start-light loader shows instead. */
export default function CarWashLoader({ label = 'Loading' }: { label?: string }) {
  const [failed, setFailed] = useState(false)
  const { rive, RiveComponent } = useRive({
    src: '/car_wash.riv',
    autoplay: false,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
    onLoadError: () => setFailed(true),
  })

  // start the first state machine; this also switches on its hover listeners
  useEffect(() => {
    if (!rive) return
    const machine = rive.stateMachineNames[0]
    if (machine) rive.play(machine)
    else rive.play()
  }, [rive])

  if (failed) return <LightsLoader label={label} />

  return (
    <div role="status" aria-live="polite" className="flex min-h-[calc(100dvh-66px)] flex-col items-center justify-center bg-[#30749F] px-4 py-8 text-cream">
      {/* touch-none: on phones, rubbing the car washes it instead of scrolling the page */}
      <div className="aspect-[4/3] w-full max-w-[560px] touch-none select-none" aria-hidden>
        <RiveComponent />
      </div>
      <p className="display mt-2 text-center text-3xl sm:text-4xl">{label}...</p>
      <p className="mt-2 text-center text-base text-cream/85">While you wait, move over the car a few times to wash it.</p>
      <p className="mt-6 text-xs text-cream/70">
        Animation:{' '}
        <a href="https://rive.app/@JcToon/" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-sun">
          JcToon
        </a>
        ,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-sun">
          CC BY 4.0
        </a>
      </p>
    </div>
  )
}