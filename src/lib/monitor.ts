/* Crash reports and email alerts. Errors from players' browsers go to Sentry (free Developer plan)
   when VITE_SENTRY_DSN is set; without it they are only written to the browser console.
   No names, cookies, headers or typed answers are sent (dataCollection below). */
type SentryApi = typeof import('@sentry/browser')

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
let sentry: Promise<SentryApi | null> | null = null

function load(): Promise<SentryApi | null> {
  if (!dsn) return Promise.resolve(null)
  sentry ??= import('@sentry/browser')
    .then((S) => {
      // Sentry's default setup also catches uncaught errors and failed promises anywhere on the page
      S.init({
        dsn,
        environment: import.meta.env.MODE,
        tracesSampleRate: 0,
        // only what's needed to fix a crash: no user info, cookies, headers, request bodies or query text
        dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
      })
      return S
    })
    .catch(() => null)
  return sentry
}

/** starts crash reporting as soon as the game opens (Sentry loads on its own, after the page) */
export function startMonitoring() {
  void load()
}

/** reports one error, with where it happened, e.g. "page crash" */
export function report(error: unknown, where?: string) {
  console.error(where ? `[${where}]` : '[error]', error)
  void load().then((S) => S?.captureException(error, where ? { tags: { where } } : undefined))
}