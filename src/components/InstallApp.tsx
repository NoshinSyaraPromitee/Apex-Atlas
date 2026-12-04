import { useEffect, useState } from 'react'
import { canPrompt, isInstalled, isIOS, onInstallChange, promptInstall } from '../lib/install'
import { Button } from './ui'

/** Home page card: "Download the app". Uses the browser's install dialog where there is one,
    and shows the Add to Home Screen steps on iPhone and in browsers without one.
    Hidden when the game is already open as the installed app. */
export default function InstallApp() {
  const [ready, setReady] = useState(canPrompt())
  const [installed, setInstalled] = useState(isInstalled())
  const [help, setHelp] = useState(false)
  const ios = isIOS()

  useEffect(
    () =>
      onInstallChange(() => {
        setReady(canPrompt())
        setInstalled(isInstalled())
      }),
    [],
  )
  useEffect(() => {
    const done = () => setInstalled(true)
    window.addEventListener('appinstalled', done)
    return () => window.removeEventListener('appinstalled', done)
  }, [])

  if (installed) return null

  const install = async () => {
    if (ready) {
      const ok = await promptInstall()
      if (ok) setInstalled(true)
    } else setHelp((h) => !h)
  }

  return (
    <div className="sheet flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <svg viewBox="0 0 24 24" className="mt-1 size-8 shrink-0 text-poster" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="6" y="2" width="12" height="20" rx="2.5" />
          <path d="M12 7v7M9 11l3 3 3-3M10 18.5h4" />
        </svg>
        <div>
          <p className="display text-3xl">Get the app</p>
          
        </div>
      </div>

      <Button onClick={install} aria-expanded={ready ? undefined : help} className="self-start">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
        Download the app
      </Button>

      {help && !ready && (
        <div className="border-t-2 border-dashed border-ink/40 pt-3 text-sm">
          {ios ? (
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Open this page in <b>Safari</b>.
              </li>
              <li>
                Tap the <b>Share</b> button (the square with an arrow pointing up).
              </li>
              <li>
                Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.
              </li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Open this page in <b>Chrome</b>, <b>Edge</b> or <b>Samsung Internet</b>.
              </li>
              <li>
                Open the browser menu (<b>⋮</b> or <b>…</b>) and choose <b>Install app</b> or <b>Add to Home screen</b>.
              </li>
            </ol>
          )}
        </div>
      )}
    </div>
  )
}