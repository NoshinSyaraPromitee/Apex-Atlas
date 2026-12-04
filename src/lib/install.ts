/* "Download the app" = install Apex Atlas as an app (a PWA). Chrome, Edge and Samsung Internet
   fire `beforeinstallprompt` once the page qualifies; we keep that event so a button can open
   the browser's own install dialog later. iPhone Safari has no such event: people add the app
   from the Share menu instead, so the button shows those steps. */

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPrompt | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // keep the browser's mini-bar away; our button opens the dialog instead
    deferred = e as InstallPrompt
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

export const canPrompt = () => deferred !== null

/** Opens the browser's install dialog. Resolves true if the person installed it. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const e = deferred
  deferred = null // each prompt can only be used once
  notify()
  await e.prompt()
  return (await e.userChoice).outcome === 'accepted'
}

export function onInstallChange(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** Already running as an installed app (opened from the home screen icon). */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)