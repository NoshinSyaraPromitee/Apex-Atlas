import { useEffect, type ReactNode } from 'react'
import { BackLink, TopBar } from '../components/ui'

/* Who players can write to about their data. Fill in the email the app is published under. */
const CONTACT_EMAIL = ''
const UPDATED = '12 December 2026'

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4 hover:text-poster">
    {children}
  </a>
)

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="sheet p-5 sm:p-7">
      <h2 id={id} className="display text-3xl sm:text-4xl">{title}</h2>
      <div className="mt-3 grid max-w-[68ch] gap-3 text-base leading-relaxed">{children}</div>
    </section>
  )
}

/** Privacy, terms, credits and the fan-game disclaimer, in plain words. */
export default function Legal() {
  useEffect(() => {
    document.title = 'Privacy, terms and credits | Apex Atlas'
  }, [])
  return (
    <>
      <TopBar />
      <main className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6 p-4 sm:p-8">
        <div>
          <BackLink />
          <h1 className="display mt-2 text-5xl sm:text-6xl">Privacy, terms and credits</h1>
          <p className="mt-2 text-dust">Last updated {UPDATED}.</p>
        </div>

        <Section id="privacy" title="Your privacy">
          <p>Apex Atlas has no accounts and no passwords, shows no ads, and never sells or shares your data for advertising.</p>
          <p>
            <strong>Kept on your device only:</strong> your lap times and best laps, your Daily Grand Prix results, your settings (look, sound, level), the
            name you type, and answers you're still typing on All flags and All capitals. Clearing this site's data in your browser, or uninstalling the app, deletes them.
          </p>
          <p>
            <strong>Sent to our game server (Google Firebase), only when you race friends, play the Daily Grand Prix or open the Leaderboard:</strong> a random
            player ID that Firebase creates for your browser, the name you choose, and your lap times and scores. A room is deleted when its last driver
            leaves. Race results and Daily Grand Prix entries are kept so everyone can see the standings. Please use a nickname, not your full name.
          </p>
          <p>
            <strong>Security checks:</strong> to stop bots, Google reCAPTCHA checks that requests come from the real game. This site is protected by reCAPTCHA
            and the Google <A href="https://policies.google.com/privacy">Privacy Policy</A> and <A href="https://policies.google.com/terms">Terms of Service</A>{' '}
            apply.
          </p>
          <p>
            <strong>Crash reports:</strong> if a page breaks, a report of the error (what failed, the page address, and the browser type) is sent to Sentry so it
            can be fixed. It doesn't include your name or your answers.
          </p>
          <p>
            <strong>Other services that load content:</strong> map pictures come from Esri, car photos from Wikimedia Commons, race photos from Pexels and some pictures from Cloudinary;
            these services receive your IP address when they send a picture, as any website does. News headlines come from Currents API, and each story opens
            on its publisher's own site, which has its own privacy policy.
          </p>
          <p>
            {CONTACT_EMAIL ? (
              <>
                To ask about your data or have a leaderboard entry removed, email <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>.
              </>
            ) : (
              <>To ask about your data or have a leaderboard entry removed, contact the publisher listed on the app's store page.</>
            )}
          </p>
        </Section>

        <Section id="terms" title="Terms of play">
          <p>Apex Atlas is free to play, for fun and learning. It's provided as it is, without guarantees that it will always be available or error-free.</p>
          <p>Pick a name that's kind. Offensive names, cheating and attempts to break the game or its servers aren't allowed, and such entries may be removed.</p>
          <p>Country names, borders and flags in the game are simplified for a quiz and aren't a statement about any political or territorial question.</p>
        </Section>

        <Section id="disclaimer" title="Unofficial fan game">
          <p>
            Apex Atlas is an unofficial fan game. It isn't associated with, endorsed by or connected to Formula 1, the FIA or any team. F1, FORMULA ONE,
            FORMULA 1, GRAND PRIX and related marks are trademarks of Formula One Licensing B.V. Car makes and team names belong to their owners and are used
            only to name what's shown.
          </p>
        </Section>

        <Section id="credits" title="Credits">
          <ul className="grid list-disc gap-2 pl-5">
            <li>
              Country data: <A href="https://github.com/mledoze/countries">World Countries</A> by Mohammed Le Doze, under the Open Database License (ODbL).
            </li>
            <li>
              Flags: <A href="https://github.com/lipis/flag-icons">flag-icons</A> by Panayiotis Lipiridis, MIT License.
            </li>
            <li>
              World map: <A href="https://www.naturalearthdata.com/">Natural Earth</A> (public domain), via <A href="https://github.com/topojson/world-atlas">world-atlas</A>{' '}
              (ISC License).
            </li>
            <li>
              Circuits: <A href="https://github.com/bacinger/f1-circuits">f1-circuits</A> by Tomislav Bacinger, MIT License.
            </li>
            <li>Map imagery: Esri, Maxar, Earthstar Geographics, shown on the Track explorer map; map display by Leaflet (BSD 2-Clause).</li>
            <li>Car photos: Wikimedia Commons contributors, credited and linked on each photo.</li>
            <li>
              Race photos on the posters: <A href="https://www.pexels.com">Pexels</A> photographers, Pexels License.
            </li>
            <li>
              Loading animation: "Clean the Car" by <A href="https://rive.app/@JcToon/">JcToon</A>, CC BY 4.0.
            </li>
            <li>
              News: headlines from <A href="https://currentsapi.services/">Currents API</A>, linking to each publisher.
            </li>
            <li>
              Font: Rubik by Hubert and Fischer, SIL Open Font License, served from this site.
            </li>
          </ul>
        </Section>
      </main>
    </>
  )
}