import { LEVELS, LEVEL_ORDER, type Level } from '../lib/quiz'

const STUB: Record<Level, string> = { beginner: 'bg-olive text-cream', medium: 'bg-sun text-ink', hard: 'bg-poster text-cream' }

const ticket = (on: boolean) =>
  `stub cursor-pointer transition-transform has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-sea ${
    on ? 'bg-sun shadow-[0_0_0_3px_#2A1D17,5px_6px_0_3px_#2A1D17]' : 'shadow-[0_0_0_2px_#2A1D17] hover:-translate-y-0.5'
  }`

/** Beginner / Medium / Hard as admission tickets. The stub shows the pit-stop penalty.
    Flag sprint and Capitals pass onAllFlags to add a fourth ticket: every flag (or capital) on one page. */
export default function LevelPicker({
  value,
  onChange,
  disabled,
  allFlags = false,
  onAllFlags,
  allLabel = 'All flags',
}: {
  value: Level
  onChange: (l: Level) => void
  disabled?: boolean
  allFlags?: boolean
  onAllFlags?: () => void
  allLabel?: string
}) {
  return (
    <fieldset disabled={disabled} className="disabled:opacity-60">
      <legend className="display mb-3 text-2xl">Pick your level</legend>
      <div className="flex flex-col gap-3">
        {LEVEL_ORDER.map((l) => {
          const on = !allFlags && value === l
          return (
            <label key={l} className={ticket(on)}>
              <input type="radio" name="level" value={l} checked={on} onChange={() => onChange(l)} className="sr-only" />
              <span className={`stub-n w-16 text-base ${on ? 'bg-ink text-sun' : STUB[l]}`}>{LEVELS[l].penaltyMs / 1000}s</span>
              <span className="flex flex-1 items-center px-4 py-3 text-xl font-black">{LEVELS[l].title}</span>
            </label>
          )
        })}
        {onAllFlags && (
          <label className={ticket(allFlags)}>
            <input type="radio" name="level" value="all" checked={allFlags} onChange={onAllFlags} className="sr-only" />
            <span className={`stub-n w-16 text-base ${allFlags ? 'bg-ink text-sun' : 'bg-sea text-cream'}`}>All</span>
            <span className="flex flex-1 items-center px-4 py-3 text-xl font-black">{allLabel}</span>
          </label>
        )}
      </div>
    </fieldset>
  )
}
