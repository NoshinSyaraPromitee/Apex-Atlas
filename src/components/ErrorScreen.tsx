import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { report } from '../lib/monitor'
import { TopBar } from './ui'

const solid =
  'inline-flex min-h-12 items-center justify-center rounded-full bg-cream px-6 font-display text-lg font-bold text-ink no-underline hover:-translate-y-0.5'
const outline =
  'inline-flex min-h-12 items-center justify-center rounded-full border-2 border-cream px-6 font-display text-lg font-bold text-cream no-underline hover:bg-cream hover:text-ink'

/** The poster every error state is printed on: a headline, what happened, and a way out. */
export function ErrorScreen({ title, message, children }: { title: string; message: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-8">
      <section role="alert" className="poster poster-sky overflow-hidden text-cream">
        <div className="chequer h-4" aria-hidden />
        <div className="px-5 py-7 sm:px-9 sm:py-10">
          <h1 className="display text-5xl sm:text-7xl">{title}</h1>
          <p className="mt-4 max-w-[48ch] text-lg">{message}</p>
          <div className="mt-7 flex flex-wrap gap-3">{children}</div>
        </div>
      </section>
    </main>
  )
}

const reload = () => window.location.reload()

/** a page that no longer exists after an update ("Failed to fetch dynamically imported module") */
const isNewVersion = (e: Error) => /dynamically imported module|importing a module script failed|chunkloaderror|loading chunk/i.test(`${e.name} ${e.message}`)

// reload once to pick up the new version; never loop
function reloadOnce() {
  try {
    if (sessionStorage.getItem('apex:reloaded')) return false
    sessionStorage.setItem('apex:reloaded', '1')
    window.location.reload()
    return true
  } catch {
    return false
  }
}
setTimeout(() => {
  try {
    sessionStorage.removeItem('apex:reloaded')
  } catch {
    /* ignore */
  }
}, 15000)

type State = { error: Error | null }

class Boundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }
  static getDerivedStateFromError(error: Error): State {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isNewVersion(error) && reloadOnce()) return
    report(Object.assign(error, { componentStack: info.componentStack }), isNewVersion(error) ? 'new version' : 'page crash')
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <>
        <TopBar />
        {isNewVersion(error) ? (
          <ErrorScreen title="New version on the grid" message="Apex Atlas was updated while you were playing. Reload to get the new version.">
            <button type="button" onClick={reload} className={solid}>
              Reload
            </button>
          </ErrorScreen>
        ) : (
          <ErrorScreen title="Red flag" message="Something on this page broke, so the session was stopped. Your saved laps are safe. Restart the page, or head back to the paddock.">
            <button type="button" onClick={reload} className={solid}>
              Restart this page
            </button>
            <a href="/" className={outline}>
              Back to the paddock
            </a>
          </ErrorScreen>
        )}
      </>
    )
  }
}

/** Catches a crash on any page and shows the Red flag screen instead of a blank one.
    It starts fresh on every page change, so one broken page never blocks the rest. */
export function PageBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <Boundary key={pathname}>{children}</Boundary>
}

/** Any address that isn't a page of the game. */
export function NotFound() {
  useEffect(() => {
    document.title = 'Wrong turn | Apex Atlas'
  }, [])
  return (
    <>
      <TopBar />
      <ErrorScreen title="Wrong turn" message="There's no page at this address. The link may be old or mistyped.">
        <Link to="/" className={solid}>
          Back to the paddock
        </Link>
      </ErrorScreen>
    </>
  )
}

/** A strip at the bottom of the screen while the phone has no connection. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  if (!offline) return null
  return (
    <p role="status" className="fixed inset-x-3 bottom-3 z-[1100] mx-auto max-w-xl rounded-md bg-ink px-4 py-3 text-center text-sm font-bold text-cream shadow-[0_4px_0_#D2421C]">
      You're offline. Solo races still work; rooms, the Daily Grand Prix and the news need a connection.
    </p>
  )
}