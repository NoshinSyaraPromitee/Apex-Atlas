import { useEffect, useRef, useState } from 'react'
import { Alignment, Fit, Layout, StateMachineInputType, useRive, type StateMachineInput } from '@rive-app/react-canvas'

/** The race car from public/car.riv. Drives its two state machine inputs:
    isStarted  - on while `started` is true (a driver name is entered, or a room is being opened)
    isPressed  - on while the car is pressed (or fired, if it is a trigger)
    The state machine is found by itself, so the file's machine name does not matter.
    If the file fails to load, the car and its caption are hidden. */
export default function RiveCar({
  started,
  pressed = false,
  caption,
  className = '',
}: {
  started: boolean
  pressed?: boolean
  caption?: string
  className?: string
}) {
  const inputs = useRef<Record<string, StateMachineInput>>({})
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [holding, setHolding] = useState(false)

  const { rive, RiveComponent } = useRive({
    src: '/car.riv',
    autoplay: false,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.BottomRight }),
    onLoadError: () => setFailed(true),
  })

  // once loaded: start the first state machine and remember its inputs by name
  useEffect(() => {
    if (!rive) return
    const machine = rive.stateMachineNames[0]
    if (!machine) {
      rive.play()
      return
    }
    rive.play(machine)
    inputs.current = Object.fromEntries((rive.stateMachineInputs(machine) ?? []).map((i) => [i.name, i]))
    setReady(true)
  }, [rive])

  const setInput = (name: string, on: boolean) => {
    const input = inputs.current[name]
    if (!input) return
    if (input.type === StateMachineInputType.Trigger) {
      if (on) input.fire()
    } else input.value = on
  }

  useEffect(() => {
    if (ready) setInput('isStarted', started)
  }, [ready, started])

  useEffect(() => {
    if (ready) setInput('isPressed', pressed || holding)
  }, [ready, pressed, holding])

  if (failed) return null

  return (
    <figure className="m-0">
      <div
        className={`touch-none select-none ${className}`}
        onPointerDown={() => setHolding(true)}
        onPointerUp={() => setHolding(false)}
        onPointerLeave={() => setHolding(false)}
        onPointerCancel={() => setHolding(false)}
        role="img"
        aria-label="Race car"
      >
        <RiveComponent />
      </div>
      {caption && <figcaption className="mt-1 text-right text-xs text-dust sm:text-sm">{caption}</figcaption>}
    </figure>
  )
}