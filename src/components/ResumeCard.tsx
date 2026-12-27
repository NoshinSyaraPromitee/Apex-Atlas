import { motion, useMotionValue, useTransform } from 'framer-motion'
import { Button, linkButton } from './ui'
import { formatLap } from '../lib/quiz'
import type { SavedRun } from '../lib/resume'

const SWIPE = 110 // px the card must travel before a swipe counts

/** "Do you want to resume the game?" for a lap left unfinished.
    The buttons always work; on a phone the card can also be swiped: right to resume, left to start fresh.
    While held, the card lifts off the page. */
export default function ResumeCard({ run, onResume, onDiscard, className = '' }: { run: SavedRun; onResume: () => void; onDiscard: () => void; className?: string }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-200, 200], [-4, 4])
  const resumeShown = useTransform(x, [20, SWIPE], [0, 1])
  const freshShown = useTransform(x, [-SWIPE, -20], [1, 0])
  return (
    <div className={`relative ${className}`}>
      {/* what a swipe will do, uncovered as the card slides */}
      <div aria-hidden className="absolute inset-0 flex items-center justify-between px-5 font-display text-xl font-bold">
        <motion.span style={{ opacity: resumeShown }} className="text-grass">
          Resume
        </motion.span>
        <motion.span style={{ opacity: freshShown }} className="text-marshal">
          Start fresh
        </motion.span>
      </div>
      <motion.section
        aria-labelledby="resume-title"
        className="sheet relative p-4 sm:p-5"
        style={{ x, rotate, touchAction: 'pan-y' }}
        drag="x"
        dragSnapToOrigin
        dragElastic={0.7}
        dragConstraints={{ left: 0, right: 0 }}
        whileDrag={{ scale: 1.03, cursor: 'grabbing', boxShadow: '0 0 0 2px var(--color-ink), 8px 14px 0 rgba(42, 29, 23, 0.22)' }}
        onDragEnd={(_, info) => {
          if (info.offset.x > SWIPE) onResume()
          else if (info.offset.x < -SWIPE) onDiscard()
        }}
      >
        <h2 id="resume-title" className="display text-3xl">
          Do you want to resume the game?
        </h2>
        <p className="mt-1">
          {run.label}: {run.sectors.length} of {run.questions.length} answered, lap time {formatLap(run.lapMs)}.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={onResume}>Resume</Button>
          <button onClick={onDiscard} className={linkButton.ghost}>
            Start fresh
          </button>
          <span className="text-sm text-dust">or swipe the card</span>
        </div>
      </motion.section>
    </div>
  )
}