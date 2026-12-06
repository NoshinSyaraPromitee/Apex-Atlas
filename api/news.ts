/* GET /api/news: the latest Formula 1 headlines for the Daily Grand Prix poster.
   Runs on Vercel, so the Currents API key (NEWS_API_KEY) never reaches players' phones.
   Vercel's CDN keeps each answer for 30 minutes, so every player shares one request
   and the free plan's 250 requests a day are never used up. */
declare const process: { env: Record<string, string | undefined> }

type Raw = { id?: string; title?: string; description?: string; url?: string; image?: string | null; published?: string }
export type NewsItem = { id: string; title: string; description: string; url: string; image: string; source: string; published: string }

const KEYWORDS = 'Formula 1'

const json = (body: unknown, cache: string) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } })

// Currents sends "2026-12-06 08:12:44 +0000"; turn it into a standard date string
function toIso(s?: string) {
  if (!s) return ''
  const t = Date.parse(s.replace(' ', 'T').replace(/ ?\+0000$/, 'Z'))
  return Number.isFinite(t) ? new Date(t).toISOString() : ''
}

export async function GET() {
  const key = process.env.NEWS_API_KEY
  if (!key) return json({ news: [] }, 'no-store')
  try {
    const url = new URL('https://api.currentsapi.services/v1/search')
    url.searchParams.set('keywords', KEYWORDS)
    url.searchParams.set('language', 'en')
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } })
    if (!res.ok) return json({ news: [] }, 'public, s-maxage=300')
    const data = (await res.json()) as { news?: Raw[] }
    const seen = new Set<string>()
    const news: NewsItem[] = []
    for (const a of data.news ?? []) {
      const title = a.title?.trim()
      // only stories with a title, a link and a secure photo
      if (!title || !a.url || !a.image?.startsWith('https://')) continue
      const k = title.toLowerCase()
      if (seen.has(k)) continue
      seen.add(k)
      let source = ''
      try {
        source = new URL(a.url).hostname.replace(/^www\./, '')
      } catch {
        continue
      }
      news.push({ id: a.id ?? a.url, title, description: (a.description ?? '').trim(), url: a.url, image: a.image, source, published: toIso(a.published) })
    }
    news.sort((x, y) => (y.published || '').localeCompare(x.published || ''))
    return json({ news: news.slice(0, 6) }, 'public, s-maxage=1800, stale-while-revalidate=3600')
  } catch {
    return json({ news: [] }, 'public, s-maxage=300')
  }
}