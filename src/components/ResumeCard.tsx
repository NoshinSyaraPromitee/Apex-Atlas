import { Button, linkButton } from './ui'
import { formatLap } from '../lib/quiz'
import type { SavedRun } from '../lib/resume'

/** "Do you want to resume the game?" for a lap left unfinished */
export default function ResumeCard({ run, onResume, onDiscard, className = '' }: { run: SavedRun; onResume: () => void; onDiscard: () => void; className?: string }) {
  return (
    <section aria-labelledby="resume-title" className={`sheet p-4 sm:p-5 ${className}`}>
      <h2 id="resume-title" className="display text-3xl">
        Do you want to resume the game?
      </h2>
      <p className="mt-1">
        {run.label}: {run.sectors.length} of {run.questions.length} answered, lap time {formatLap(run.lapMs)}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={onResume}>Resume</Button>
        <button onClick={onDiscard} className={linkButton.ghost}>
          Start fresh
        </button>
      </div>
    </section>
  )
}
