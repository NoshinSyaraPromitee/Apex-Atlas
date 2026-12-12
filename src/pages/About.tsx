import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { BackLink, TopBar } from '../components/ui'

const YEAR = 2026

const MAKERS = [
  { name: 'Noshin Syara Promitee', role: 'Lead developer and designer' },
  { name: 'Mahriz Hossain', role: 'Concept, product review and testing' },
]

/** Who made the game, and who owns it. */
export default function About() {
  useEffect(() => {
    document.title = 'About | Apex Atlas'
  }, [])
  return (
    <>
      <TopBar />
      <main className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-8">
        <div>
          <BackLink />
          <h1 className="display mt-2 text-5xl sm:text-6xl">About Apex Atlas</h1>
          <p className="mt-3 max-w-[60ch] text-lg leading-relaxed">
            A geography quiz built like a race weekend: name flags, capitals, countries on the map and Grand Prix circuits against the clock, alone or with
            friends.
          </p>
        </div>

        <section aria-labelledby="makers" className="sheet p-5 sm:p-7">
          <h2 id="makers" className="display text-3xl sm:text-4xl">The team</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {MAKERS.map((m) => (
              <li key={m.name} className="border-2 border-ink p-4">
                <p className="text-xl font-bold">{m.name}</p>
                <p className="mt-1 text-dust">{m.role}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="rights" className="sheet p-5 sm:p-7">
          <h2 id="rights" className="display text-3xl sm:text-4xl">Rights</h2>
          <div className="mt-3 grid max-w-[68ch] gap-3 text-base leading-relaxed">
            <p className="font-bold">
              © {YEAR} {MAKERS.map((m) => m.name).join(' and ')}. All rights reserved.
            </p>
            <p>
              The game's code, design, artwork made for the game, and the name Apex Atlas belong to its makers. Please don't copy, republish or sell them
              without written permission.
            </p>
            <p>
              Country data, flags, maps, circuit outlines, photos and the font come from other creators and stay under their own licenses. They're listed
              under{' '}
              <Link to="/legal" className="font-bold underline underline-offset-4 hover:text-poster">
                Credits
              </Link>
              .
            </p>
            <p>
              Apex Atlas is an unofficial fan game and isn't associated with Formula 1, the FIA or any team.{' '}
              <Link to="/legal" className="font-bold underline underline-offset-4 hover:text-poster">
                Privacy, terms and credits
              </Link>
            </p>
          </div>
        </section>
      </main>
    </>
  )
}
