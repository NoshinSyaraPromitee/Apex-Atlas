/* GET /api/news: the latest Formula 1 headlines for the Daily Grand Prix poster.
   Runs on Vercel, so the Currents API key (NEWS_API_KEY) never reaches players' phones.
   Vercel's CDN keeps each answer for 30 minutes, so every player shares one request
   and the free plan's 250 requests a day are never used up.
   Safety: extra ?query text is refused (it would skip the CDN copy and spend the quota),
   a warm server reuses its last answer for 30 minutes too, and only http/https links get through. */
declare const process: { env: Record<string, string | undefined> }

type Raw = { id?: string; title?: string; description?: string; url?: string; image?: string | null; published?: string }
export type NewsItem = { id: string; title: string; description: string; url: string; image: string; source: string; published: string }

const KEYWORDS = 'Formula 1'

// is this a Formula 1 racing story? (Currents matches "Formula 1" loosely, so spreadsheet and coding articles slip in)
const F1_NAME = /\bformula\s?(1|one)\b|\bgrand prix\b/i
const F1_SHORT = /\bf1\b/i
const PADDOCK = /\b(verstappen|hamilton|leclerc|norris|piastri|russell|antonelli|alonso|stroll|gasly|ocon|albon|sainz|h[u\u00fc]lkenberg|bortoleto|bearman|lawson|hadjar|tsunoda|colapinto|bottas|p[e\u00e9]rez|ferrari|mclaren|red bull|mercedes|williams|alpine|aston martin|haas|sauber|audi|racing bulls|cadillac|fia|pit ?stop|pole position|qualifying|podium|paddock)\b/i
const OFF_TOPIC = /\b(excel|spreadsheets?|google sheets|formula bar|vlookup|xlookup|pivot table|python|javascript|typescript|java|c\+\+|programming|coding|coder|developers?|software|github|sql|api|f1[- ]score|machine learning|deep learning|neural|algorithm|dataset|keyboard|f1 key|function key|laptop|smartphone|crypto|stock market|formula milk|baby formula|infant formula)\b/i
function isF1Story(title: string, description: string) {
  const text = `${title} ${description}`
  if (OFF_TOPIC.test(text)) return false
  return F1_NAME.test(text) || (F1_SHORT.test(text) && PADDOCK.test(text))
}

const json = (body: unknown, cache: string, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } })

// Currents sends "2026-12-06 08:12:44 +0000"; turn it into a standard date string
function toIso(s?: string) {
  if (!s) return ''
  const t = Date.parse(s.replace(' ', 'T').replace(/ ?\+0000$/, 'Z'))
  return Number.isFinite(t) ? new Date(t).toISOString() : ''
}

const FRESH_MS = 30 * 60 * 1000
let last: { at: number; news: NewsItem[] } | null = null

export async function GET(request: Request) {
  // /api/news?anything would be a new CDN address and a new paid call: refuse it
  if (new URL(request.url).search) return json({ error: 'This address takes no options.' }, 'public, s-maxage=86400', 400)
  const key = process.env.NEWS_API_KEY
  if (!key) return json({ news: [] }, 'no-store')
  if (last && Date.now() - last.at < FRESH_MS) return json({ news: last.news }, 'public, s-maxage=1800, stale-while-revalidate=3600')
  try {
    const url = new URL('https://api.currentsapi.services/v1/search')
    url.searchParams.set('keywords', KEYWORDS)
    url.searchParams.set('language', 'en')
    url.searchParams.set('page_size', '100') // plenty, so enough are left after the F1 check below
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } })
    if (!res.ok) {
      console.error(`news: Currents answered ${res.status}`)
      return json({ news: [] }, 'public, s-maxage=300')
    }
    const data = (await res.json()) as { news?: Raw[] }
    const seen = new Set<string>()
    const news: NewsItem[] = []
    for (const a of data.news ?? []) {
      const title = a.title?.trim()
      // only stories with a title, a link and a secure photo
      if (!title || !a.url || !a.image?.startsWith('https://')) continue
      if (!isF1Story(title, a.description ?? '')) continue
      const k = title.toLowerCase()
      if (seen.has(k)) continue
      seen.add(k)
      // the link must be a real web page: never javascript: or data: links
      let source = ''
      try {
        const link = new URL(a.url)
        if (link.protocol !== 'https:' && link.protocol !== 'http:') continue
        source = link.hostname.replace(/^www\./, '')
      } catch {
        continue
      }
      news.push({ id: a.id ?? a.url, title, description: (a.description ?? '').trim(), url: a.url, image: a.image, source, published: toIso(a.published) })
    }
    news.sort((x, y) => (y.published || '').localeCompare(x.published || ''))
    last = { at: Date.now(), news: news.slice(0, 6) }
    return json({ news: last.news }, 'public, s-maxage=1800, stale-while-revalidate=3600')
  } catch (e) {
    console.error('news: request failed', e)
    return json({ news: [] }, 'public, s-maxage=300')
  }
}