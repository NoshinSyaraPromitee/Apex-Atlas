import { CAR_SETS, type CarSet } from '../lib/cars'

/** Guess the car: road cars, F1 cars or a mix. */
export default function CarSetPicker({ value, onChange, name = 'carset' }: { value: CarSet; onChange: (c: CarSet) => void; name?: string }) {
  return (
    <fieldset className="max-w-md">
      <legend className="display mb-3 text-2xl">Which cars?</legend>
      <div className="grid grid-cols-3 gap-2">
        {CAR_SETS.map((c) => (
          <label
            key={c.id}
            className={`flex min-h-12 cursor-pointer items-center justify-center rounded-md border-2 border-ink px-2 text-center font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-sea ${
              value === c.id ? 'bg-ink text-cream hover:bg-[#3a2a21]' : 'hover:bg-sun'
            }`}
          >
            <input type="radio" name={name} value={c.id} checked={value === c.id} onChange={() => onChange(c.id)} className="sr-only" />
            {c.title}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export const carSetTitle = (c: CarSet) => CAR_SETS.find((s) => s.id === c)?.title ?? 'Mix'