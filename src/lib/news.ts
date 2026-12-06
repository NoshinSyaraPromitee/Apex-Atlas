/* Today's racing headlines for the Daily Grand Prix poster, from /api/news (see api/news.ts). */
export type NewsItem = { id: string; title: string; description: string; url: string; image: string; source: string; published: string }

let request: Promise<NewsItem[]> | null = null

/** the headlines, fetched once per visit; an empty list when there is no news or no connection */
export function loadNews(): Promise<NewsItem[]> {
  request ??= fetch('/api/news')
    .then((r) => (r.ok ? r.json() : { news: [] }))
    .then((d: { news?: unknown }) => (Array.isArray(d.news) ? (d.news as NewsItem[]) : []))
    .catch(() => [])
  return request
}

/** resolves true once the picture has downloaded, false if it fails or takes longer than 5 seconds */
export function imageLoads(src: string, ms = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    const t = setTimeout(() => resolve(false), ms)
    img.onload = () => {
      clearTimeout(t)
      resolve(true)
    }
    img.onerror = () => {
      clearTimeout(t)
      resolve(false)
    }
    img.src = src
  })
}

/** "2 hours ago", "3 days ago" */
export function timeAgo(iso: string) {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const min = Math.max(1, Math.round((Date.now() - t) / 60000))
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`
  const d = Math.round(h / 24)
  return `${d} ${d === 1 ? 'day' : 'days'} ago`
}