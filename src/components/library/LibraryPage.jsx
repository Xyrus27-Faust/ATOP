import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import SiteLayout from '@/components/SiteLayout'
import { useAsync } from '@/dashboard/useAsync'
import { PAGE_SIZE } from '@/dashboard/paging'
import { buildBlocks, byCategory, OTHERS_STEP, pageBlocks } from '@/lib/libraryBlocks'
import { getLibrary, getLibraryEntry } from '@/lib/library'
import { bracketLabel, bracketRank, isWebLink, labelFor, placementMeta, REGIONS, videoEmbed } from '@/lib/pearlAwards'

/**
 * The e-library (ATOP, 2026-12-09): every judged entry of the edition, by category and then LGU level,
 * with its executive summary and its place in that level. The page the QR on a certificate and on the
 * results slides opens.
 *
 * <p>Public and read-only. The API sends no score, vote or contact, so there is nothing to hide here.</p>
 */

// Winners first in a bracket, then the other finalists, then the rest who took part; each by place
// (the API places everyone, below the floor included, so the title only breaks a shared place).
const PLACE_ORDER = ['GrandWinner', 'FirstRunnerUp', 'SecondRunnerUp', 'Finalist']
const standing = (e) => (e.placement ? PLACE_ORDER.indexOf(e.placement) : PLACE_ORDER.length)
const byStanding = (a, b) =>
  a.categoryNumber - b.categoryNumber
  || bracketRank(a.bracket) - bracketRank(b.bracket)
  || standing(a) - standing(b)
  || (a.rank ?? 1e9) - (b.rank ?? 1e9)
  || a.title.localeCompare(b.title)

// "Region I — Ilocos Region" reads as just "Ilocos Region" on a phone.
const regionName = (value) => labelFor(REGIONS, value).split(' — ').at(-1)

// Search ignores case, accents and extra spaces; every word typed must appear somewhere in the entry.
const norm = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

// Wraps the typed words in <mark> so a visitor sees why a row matched.
function Hl({ text, words }) {
  if (words.length === 0) return text
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))
}

// Short names for the jump pills on the page edge, which is only a thumb wide.
const LEVEL_SHORT = { Province: 'Province', HUC: 'Urban City', ComponentCity: 'Component', Municipality: 'Municipal' }

const entriesLabel = (n) => `${n} entr${n === 1 ? 'y' : 'ies'}`

// What the badge says: the award for a winner, otherwise Finalist or Participated.
function standingBadge(e) {
  if (e.placement && e.placement !== 'Finalist') {
    const p = placementMeta(e.placement)
    return e.placement === 'GrandWinner'
      ? { text: p.short, icon: 'fa-star', tone: 'grand' }
      : { text: p.short, icon: p.icon, tone: 'win' }
  }
  return e.placement ? { text: 'Finalist', icon: 'fa-circle-check', tone: 'fin' } : { text: 'Participated', icon: 'fa-flag', tone: 'out' }
}

// Entries already read stay in memory, so closing and reopening one (or Expand all) costs nothing.
const entryCache = new Map()
function loadEntry(id) {
  if (!entryCache.has(id)) {
    entryCache.set(id, getLibraryEntry(id).catch((err) => { entryCache.delete(id); throw err }))
  }
  return entryCache.get(id)
}

// A still and a play button; the player (a heavy third-party page) loads only when it is tapped.
function VideoFrame({ embed, label }) {
  const [play, setPlay] = useState(false)
  const ytId = embed.provider === 'YouTube' ? embed.embedUrl.split('/embed/')[1]?.split('?')[0] : null
  if (play) {
    const src = `${embed.embedUrl}${embed.embedUrl.includes('?') ? '&' : '?'}autoplay=1`
    return <div className="lb-frame"><iframe src={src} title={label} allow="autoplay; fullscreen" allowFullScreen /></div>
  }
  return (
    <button type="button" className="lb-frame lb-poster" onClick={() => setPlay(true)} aria-label={`Play video: ${label}`}>
      {ytId && <img src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`} alt="" loading="lazy" />}
      <span className="lb-play"><i className="fas fa-play" aria-hidden="true" /></span>
    </button>
  )
}

// One criterion: the full text stays whole, the reader chooses what to open.
function Fold({ id, title, open, setOpen, children }) {
  return (
    <details className="lb-fold" open={open.has(id)} onToggle={(ev) => setOpen(id, ev.currentTarget.open)}>
      <summary>
        <span>{title}</span>
        <i className="fas fa-chevron-down" aria-hidden="true" />
      </summary>
      {children}
    </details>
  )
}

function EntryDetail({ id, onClose }) {
  const { loading, error, data, reload } = useAsync(() => loadEntry(id), [id])
  // The summary starts open; each criterion starts folded.
  const [open, setOpenSet] = useState(() => new Set(['summary']))
  const setOpen = (key, on) => setOpenSet((cur) => {
    if (cur.has(key) === on) return cur
    const next = new Set(cur)
    if (on) next.add(key)
    else next.delete(key)
    return next
  })
  if (loading) {
    return (
      <div className="lb-note lb-skel-row" aria-busy="true" aria-label="Loading the entry">
        <span /><span /><span />
      </div>
    )
  }
  if (error) {
    return (
      <div className="lb-note">
        <p>We couldn&rsquo;t load this entry.</p>
        <button type="button" className="lb-btn" onClick={reload}>Try again</button>
      </div>
    )
  }
  const videos = data.videos.filter((v) => isWebLink(v.url))
  const keys = [...(data.executiveSummary ? ['summary'] : []), ...data.narratives.map((n) => n.criterion)]
  const allOpen = keys.length > 0 && keys.every((k) => open.has(k))
  return (
    <div className="lb-detail">
      <div className="lb-head">
        {keys.length > 1 && (
          <button type="button" className="lb-btn lb-toggle" onClick={() => setOpenSet(allOpen ? new Set() : new Set(keys))}>
            <i className={`fas fa-angles-${allOpen ? 'up' : 'down'}`} aria-hidden="true" /> {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        )}
        <button type="button" className="lb-btn lb-head-close" onClick={onClose}>
          <i className="fas fa-xmark" aria-hidden="true" /> Close
        </button>
      </div>
      <div className={`lb-cols${videos.length ? ' lb-has-aside' : ''}`}>
        {data.executiveSummary && (
          <div className="lb-sum">
            <Fold id="summary" title="Executive summary" open={open} setOpen={setOpen}>
              <p className="lb-text">{data.executiveSummary}</p>
            </Fold>
          </div>
        )}
        {videos.length > 0 && (
          <div className="lb-aside">
            <h4 className="lb-h">Videos</h4>
            {videos.map((v) => {
              const embed = videoEmbed(v.url)
              return (
                <div key={v.label} className="lb-video">
                  {embed && <VideoFrame embed={embed} label={v.label} />}
                  <a href={v.url} target="_blank" rel="noopener noreferrer">
                    <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> {v.label}
                  </a>
                </div>
              )
            })}
          </div>
        )}
        <div className="lb-rest">
          {data.narratives.map((n) => (
            <Fold key={n.criterion} id={n.criterion} title={n.criterion} open={open} setOpen={setOpen}>
              <p className="lb-text">{n.text}</p>
            </Fold>
          ))}
        </div>
      </div>
      {keys.length === 0 && videos.length === 0 && (
        <p className="lb-muted">This entry has no narrative or video to show.</p>
      )}
      <button type="button" className="lb-btn lb-close" onClick={onClose}>
        <i className="fas fa-chevron-up" aria-hidden="true" /> Close entry
      </button>
    </div>
  )
}

function EntryCard({ e, words }) {
  const [open, setOpen] = useState(false)
  const row = useRef(null)
  const badge = standingBadge(e)
  const close = () => {
    setOpen(false)
    row.current?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <li className={`lb-entry${badge.tone === 'grand' ? ' lb-top1' : badge.tone === 'win' ? ' lb-top3' : ''}`}>
      <button ref={row} type="button" className="lb-row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="lb-title"><Hl text={e.title} words={words} /></span>
        <span className="lb-lgu"><Hl text={`${e.lguName} · ${regionName(e.region)}`} words={words} /></span>
        <span className={`lb-badge lb-${badge.tone}`}>
          <i className={`fas ${badge.icon}`} aria-hidden="true" /> {badge.text}
        </span>
        {!open && e.summary && <span className="lb-snip">{e.summary}</span>}
        {!open && (
          <span className="lb-more">
            Read full entry <i className="fas fa-chevron-down" aria-hidden="true" />
          </span>
        )}
      </button>
      {open && <EntryDetail id={e.id} onClose={close} />}
    </li>
  )
}

// An "other" entry as one pocket of a hanging file: only its lip (title and region) shows until it is
// pulled out. Pulling it out reads the full entry, same as a winner's card.
function OtherPocket({ e, words }) {
  const [open, setOpen] = useState(false)
  const row = useRef(null)
  const close = () => {
    setOpen(false)
    row.current?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <li className="lb-pk">
      <button ref={row} type="button" className="lb-pk-row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="lb-pk-tx">
          <span className="lb-pk-title"><Hl text={e.title} words={words} /></span>
          <span className="lb-pk-lgu"><Hl text={`${e.lguName} · ${regionName(e.region)}`} words={words} /></span>
        </span>
        <i className={`fas fa-chevron-${open ? 'up' : 'down'}`} aria-hidden="true" />
      </button>
      {open && <EntryDetail id={e.id} onClose={close} />}
    </li>
  )
}

// One LGU level of a category: winners and finalists always show; everyone else who took part sits behind
// "Other entries (N)" and opens ten at a time. `forceOpen` (a search is active) shows them all, so a hit
// is never hidden behind the button.
function Bracket({ b, words, forceOpen }) {
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(OTHERS_STEP)
  const isOpen = forceOpen || open
  const visible = forceOpen ? b.others : b.others.slice(0, shown)
  const left = b.others.length - visible.length
  const listId = `lb-others-${b.number}-${b.bracket}`
  return (
    <div id={`lb-b-${b.number}-${b.bracket}`} className="lb-bk">
      <h3 className="lb-level">{bracketLabel(b.bracket)} <span>· {entriesLabel(b.size)}</span></h3>
      {b.tops.length > 0 && <ul className="lb-list">{b.tops.map((e) => <EntryCard key={e.id} e={e} words={words} />)}</ul>}
      {b.others.length > 0 && (
        <>
          {!forceOpen && (
            <button type="button" className="lb-others" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
              <span>{open ? 'Hide' : 'Show'} {b.others.length} other {b.others.length === 1 ? 'entry' : 'entries'}</span>
              <i className={`fas fa-chevron-${open ? 'up' : 'down'}`} aria-hidden="true" />
            </button>
          )}
          {isOpen && (
            <>
              <ul id={listId} className="lb-pockets">{visible.map((e) => <OtherPocket key={e.id} e={e} words={words} />)}</ul>
              {left > 0 && (
                <div className="lb-more-wrap">
                  <button type="button" className="lb-btn" onClick={() => setShown((n) => n + OTHERS_STEP)}>
                    Show {Math.min(OTHERS_STEP, left)} more <span className="lb-left">({left} left)</span>
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

// The category index: a bar that names the current choice and opens the whole list, full names and counts,
// one tap to pick. With 15 long names a scrolling chip row hid most of them. Counts follow the search and
// level, so the list shows where the hits are.
function CategoryPicker({ categories, counts, total, value, onPick }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const current = categories.find((c) => String(c.number) === value)
  const pick = (v) => {
    onPick(v)
    setOpen(false)
  }
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    wrap.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <div className="lb-field" ref={wrap}>
      <span id="lb-cat-label">Category</span>
      <button type="button" className="lb-catbar" aria-expanded={open} aria-controls="lb-cat-list" aria-labelledby="lb-cat-label lb-cat-now" onClick={() => setOpen((o) => !o)}>
        <span id="lb-cat-now" className="lb-catbar-name">
          {current ? `C${current.number} · ${current.name}` : `All ${categories.length} categories`}
        </span>
        <b>{current ? (counts.get(current.number) ?? 0) : total}</b>
        <i className={`fas fa-chevron-${open ? 'up' : 'down'}`} aria-hidden="true" />
      </button>
      {open && (
        <ul id="lb-cat-list" className="lb-cats">
          <li>
            <button type="button" className="lb-cat-opt" aria-pressed={value === ''} onClick={() => pick('')}>
              <span>All categories</span> <b>{total}</b>
            </button>
          </li>
          {categories.map((c) => {
            const n = counts.get(c.number) ?? 0
            if (n === 0 && value !== String(c.number)) return null
            return (
              <li key={c.number}>
                <button type="button" className="lb-cat-opt" aria-pressed={value === String(c.number)} onClick={() => pick(String(c.number))}>
                  <span><em>C{c.number}</em> {c.name}</span> <b>{n}</b>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Library({ data }) {
  // Search, filters and page live in the URL, so Back returns to the page you left and a view can be shared.
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const category = params.get('c') ?? ''
  const level = params.get('l') ?? ''
  const urlPage = Math.max(1, Number(params.get('page')) || 1)
  const top = useRef(null)
  const change = (patch, { replace = true } = {}) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k))
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace })
  }
  const setQuery = (v) => change({ q: v })
  const setCategory = (v) => change({ c: v })
  const setLevel = (v) => change({ l: v })

  const sorted = useMemo(() => [...data.entries].sort(byStanding), [data])
  const categories = useMemo(() => {
    const seen = new Map()
    for (const e of sorted) if (!seen.has(e.categoryNumber)) seen.set(e.categoryNumber, e.categoryName)
    return [...seen].map(([number, name]) => ({ number, name }))
  }, [sorted])
  const levels = useMemo(
    () => [...new Set(sorted.map((e) => e.bracket))].sort((a, b) => bracketRank(a) - bracketRank(b)),
    [sorted],
  )

  const haystacks = useMemo(
    () => new Map(sorted.map((e) => [e.id, norm(`${e.title} ${e.lguName} ${regionName(e.region)} ${e.categoryName}`)])),
    [sorted],
  )
  const q = norm(query)
  const tokens = q ? q.split(' ') : []
  const words = query.trim() ? query.trim().split(/\s+/) : []
  const fits = sorted.filter((e) => (!level || e.bracket === level) && tokens.every((t) => haystacks.get(e.id).includes(t)))
  const counts = new Map()
  for (const e of fits) counts.set(e.categoryNumber, (counts.get(e.categoryNumber) ?? 0) + 1)
  const matches = category ? fits.filter((e) => String(e.categoryNumber) === category) : fits

  // With a search typed, every hit shows (Other entries open); otherwise they stay collapsed.
  const searching = q !== ''
  const paged = pageBlocks(buildBlocks(matches, searching), urlPage, PAGE_SIZE)
  // Levels of the chosen category on this page, for the jump pills under its edge tab.
  const onPage = category ? paged.blocks.filter((b) => String(b.number) === category).map((b) => b.bracket) : []
  const narrow = useSyncExternalStore(watchNarrow, isNarrow, () => false)
  const turn = (page) => {
    change({ page: page > 1 ? String(page) : '' }, { replace: false })
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const clear = () => setParams({}, { replace: true })
  const pickTab = (v) => {
    setCategory(v)
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <section ref={top} className="lb-card lb-intro">
        <h1 className="lb-h1">{data.editionYear ? `${data.editionYear} entries and winners` : 'Entries and winners'}</h1>
        <div className="lb-find">
          <label className="lb-field"><span>Search</span>
            <span className="lb-search">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input
                type="search"
                enterKeyHint="search"
                placeholder="Your LGU or entry name"
                aria-label="Search by LGU, entry name, region or category"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button type="button" className="lb-x" aria-label="Clear search" onClick={() => setQuery('')}>
                  <i className="fas fa-xmark" aria-hidden="true" />
                </button>
              )}
            </span>
          </label>
          <label className="lb-field"><span>LGU level</span>
            <select className="lb-select" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Filter by LGU level">
              <option value="">All levels</option>
              {levels.map((l) => <option key={l} value={l}>{bracketLabel(l)}</option>)}
            </select>
          </label>
        </div>
        <div className="lb-filters">
          <CategoryPicker categories={categories} counts={counts} total={fits.length} value={category} onPick={setCategory} />
        </div>
        <p className="lb-count" aria-live="polite">{entriesLabel(matches.length)}{q && <> for &ldquo;{query.trim()}&rdquo;</>}. Tap one to read it in full.</p>
      </section>

      {matches.length === 0 && (
        <div className="lb-card lb-state">
          <p>{data.entries.length === 0 ? 'No judged entries yet.' : 'No entry matches this search.'}</p>
          {data.entries.length > 0 && <button type="button" className="lb-btn" onClick={clear}>Clear filters</button>}
        </div>
      )}

      {byCategory(paged.blocks).map((c) => (
        <section key={c.number} className="lb-card lb-cat">
          <header className="lb-cat-head">
            <span className="lb-cat-num">C{c.number}</span>
            <h2 className="lb-cat-name">{c.name}</h2>
          </header>
          {c.blocks.map((b) => <Bracket key={b.bracket} b={b} words={words} forceOpen={searching} />)}
        </section>
      ))}

      {/* Index tabs on the page edge, like a thick book: one tap goes to that category, the open one names itself. */}
      <nav className="lb-thumbs" aria-label="Categories">
        <button type="button" className="lb-tab" aria-pressed={category === ''} aria-label="All categories" onClick={() => pickTab('')}>
          <span className="lb-tab-nm">All categories</span><span>All</span>
        </button>
        {categories.map((c) => {
          if (!counts.get(c.number) && String(c.number) !== category) return null
          const active = category === String(c.number)
          return (
            <Fragment key={c.number}>
              <button type="button" className="lb-tab" aria-pressed={active} aria-label={`C${c.number} ${c.name}`} onClick={() => pickTab(String(c.number))}>
                <span className="lb-tab-nm">{c.name}</span><span>C{c.number}</span>
              </button>
              {active && onPage.length > 1 && onPage.map((l) => (
                <button key={l} type="button" className="lb-sub" aria-label={`Jump to ${bracketLabel(l)}`} onClick={() => document.getElementById(`lb-b-${c.number}-${l}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                  {LEVEL_SHORT[l] ?? l}
                </button>
              ))}
            </Fragment>
          )
        })}
      </nav>

      {paged.pages > 1 && (
        <nav className="lb-pager" aria-label="Pages">
          <button type="button" className="lb-btn lb-pg-prev" disabled={paged.page <= 1} onClick={() => turn(paged.page - 1)}>
            <i className="fas fa-chevron-left" aria-hidden="true" /> Previous<span className="lb-pg-word"> page</span>
          </button>
          <ol className="lb-pages">
            {pageItems(paged.page, paged.pages, narrow ? 0 : 1).map((n, i) => (
              <li key={n === '…' ? `gap${i}` : n}>
                {n === '…' ? (
                  <span className="lb-gap" aria-hidden="true">…</span>
                ) : (
                  <button
                    type="button"
                    className="lb-btn lb-pg"
                    aria-label={`Page ${n}`}
                    aria-current={n === paged.page ? 'page' : undefined}
                    onClick={() => n !== paged.page && turn(n)}
                  >
                    {n}
                  </button>
                )}
              </li>
            ))}
          </ol>
          <button type="button" className="lb-btn lb-pg-next" disabled={paged.page >= paged.pages} onClick={() => turn(paged.page + 1)}>
            Next<span className="lb-pg-word"> page</span> <i className="fas fa-chevron-right" aria-hidden="true" />
          </button>
        </nav>
      )}

      {paged.pages > 1 && (
        <button type="button" className="lb-btn lb-top" onClick={() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <i className="fas fa-arrow-up" aria-hidden="true" /> Back to search
        </button>
      )}
    </>
  )
}

// Page numbers for the pager: 1 2 3 4 5 … 57. "…" marks a gap; siblings is how many numbers sit beside the current page.
function pageItems(page, pages, siblings) {
  const range = (a, b) => Array.from({ length: Math.max(b - a + 1, 0) }, (_, i) => a + i)
  if (pages <= siblings * 2 + 5) return range(1, pages)
  const first = 1
  const last = pages
  const start = Math.max(Math.min(page - siblings, pages - siblings * 2 - 2), 3)
  const end = Math.min(Math.max(page + siblings, siblings * 2 + 3), pages - 2)
  return [
    first,
    start > 3 ? '…' : 2,
    ...range(start, end),
    end < pages - 2 ? '…' : pages - 1,
    last,
  ]
}

const narrowQuery = '(max-width: 767px)'
const watchNarrow = (cb) => {
  const m = window.matchMedia(narrowQuery)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
const isNarrow = () => window.matchMedia(narrowQuery).matches

export default function LibraryPage() {
  const { loading, error, data, reload } = useAsync(getLibrary, [])
  useEffect(() => {
    const prev = document.title
    document.title = 'E-Library · ATOP Pearl Awards'
    return () => { document.title = prev }
  }, [])

  return (
    <SiteLayout page="library">
    <div className="lb">
      <main className="lb-main">
        {loading ? (
          <div className="lb-card lb-skel" aria-busy="true" aria-label="Loading the e-library">
            {[0, 1, 2, 3].map((i) => <div key={i} className="lb-skel-row"><span /><span /><span /></div>)}
          </div>
        ) : error ? (
          <div className="lb-card lb-state">
            <p>We couldn&rsquo;t load the e-library. Check your connection and try again.</p>
            <button type="button" className="lb-btn" onClick={reload}>Try again</button>
          </div>
        ) : !data.announced ? (
          <div className="lb-card lb-state">
            <i className="fas fa-hourglass-half" aria-hidden="true" />
            <p>The entries and winners will be posted here once the results are announced.</p>
          </div>
        ) : (
          <Library data={data} />
        )}
      </main>
      <style>{CSS}</style>
    </div>
    </SiteLayout>
  )
}

const CSS = `
  .lb { --site-h: 71px; background: var(--off-white); color: var(--text-body); font-family: var(--font-body); }
  .lb-main { max-width: 760px; margin: 12px auto 0; padding: 0 16px calc(48px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 12px; }
  .lb-intro { scroll-margin-top: calc(var(--site-h) + 8px); }
  .lb-row { scroll-margin-top: calc(var(--site-h) + 56px); }
  .lb-card { background: var(--white); border-radius: 14px; padding: 16px; border: 1px solid var(--gray-200); }
  .lb-state { text-align: center; padding: 48px 16px; color: var(--gray-600); display: flex; flex-direction: column; gap: 14px; align-items: center; }
  .lb-state p { margin: 0; }
  .lb-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 18px;
    border: 1px solid var(--gray-200); border-radius: 12px; background: var(--gray-100); touch-action: manipulation;
    color: var(--navy); font-family: var(--font-heading); font-weight: 700; font-size: 0.92rem; cursor: pointer;
    -webkit-tap-highlight-color: transparent; transition: transform 150ms ease-out;
  }
  .lb-btn:active:not(:disabled) { transform: scale(0.97); }
  .lb-btn:disabled { opacity: 0.45; cursor: default; }
  .lb-h1 { margin: 0; text-wrap: balance; font-family: var(--font-heading); font-weight: 800; color: var(--navy); font-size: clamp(1.2rem, 5.5vw, 1.5rem); line-height: 1.2; }
  .lb-search {
    display: flex; align-items: center; gap: 10px; border: 2px solid var(--gray-200); border-radius: 12px;
    padding: 0 14px; min-height: 52px; background: var(--white); color: var(--gray-600);
  }
  .lb-search input::-webkit-search-cancel-button { display: none; }
  .lb-x { flex: none; width: 44px; height: 44px; margin-right: -14px; border: 0; background: none; color: var(--gray-600); font-size: 1rem; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-x:active { color: var(--navy); }
  .lb-x:focus-visible { outline: 2px solid var(--navy); outline-offset: -4px; border-radius: 12px; }
  .lb mark { background: rgba(200, 168, 75, 0.45); color: inherit; border-radius: 3px; padding: 0 1px; }
  .lb-search:focus-within { border-color: var(--navy-light); box-shadow: 0 0 0 3px rgba(200, 168, 75, 0.35); }
  .lb-search input { flex: 1; min-width: 0; border: 0; outline: none; padding: 12px 0; font: inherit; font-size: 16px; color: var(--navy); background: transparent; }
  .lb-find { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin-top: 12px; }
  .lb-filters { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin-top: 12px; }
  /* Category index: one bar for the current choice, a full list of names and counts under it. */
  .lb-catbar { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 8px 14px; border: 2px solid var(--gray-200); border-radius: 12px; background: var(--white); color: var(--navy); font-family: var(--font-heading); font-weight: 700; font-size: 0.95rem; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform 150ms ease-out; }
  .lb-catbar:active { transform: scale(0.99); }
  .lb-catbar:focus-visible, .lb-cat-opt:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  .lb-catbar-name { flex: 1; min-width: 0; overflow-wrap: anywhere; line-height: 1.3; }
  .lb-catbar b, .lb-cat-opt b { flex: none; font-variant-numeric: tabular-nums; font-weight: 600; color: var(--gray-600); }
  .lb-catbar i { flex: none; font-size: 0.8rem; }
  .lb-cats { list-style: none; margin: 0; padding: 4px; max-height: min(58vh, 26rem); overflow-y: auto; overscroll-behavior: contain; border: 1px solid var(--gray-200); border-radius: 12px; background: var(--white); }
  .lb-cat-opt { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; padding: 6px 12px; border: 0; border-radius: 8px; background: none; color: var(--navy); font: inherit; font-weight: 600; font-size: 0.95rem; line-height: 1.3; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-cat-opt em { font-style: normal; font-weight: 800; color: var(--gray-600); margin-right: 4px; }
  .lb-cat-opt:active { background: var(--gray-200); }
  @media (hover: hover) { .lb-cat-opt:hover { background: var(--gray-100); } }
  .lb-cat-opt[aria-pressed="true"] { background: var(--navy); color: var(--white); }
  .lb-cat-opt[aria-pressed="true"] em, .lb-cat-opt[aria-pressed="true"] b { color: var(--white); }
  /* Other entries: a full-width bar under the winners and finalists. */
  .lb-others { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: calc(100% - 24px); min-height: 48px; margin: 12px; padding: 0 16px; border: 1px solid var(--gray-200); border-radius: 12px; background: var(--gray-100); color: var(--navy); font-family: var(--font-heading); font-weight: 700; font-size: 0.92rem; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform 150ms ease-out; }
  .lb-others:active { background: var(--gray-200); transform: scale(0.99); }
  .lb-others:focus-visible { outline: 2px solid var(--navy); outline-offset: -4px; }
  .lb-others i { flex: none; font-size: 0.8rem; }
  /* Other entries: pockets of one hanging file, one tone; only the lip shows until a pocket is pulled out. */
  .lb-bk { scroll-margin-top: calc(var(--site-h) + 56px); }
  .lb-pockets { list-style: none; margin: 0 12px 12px; padding: 10px 8px; background: var(--gray-100); border: 1px solid var(--gray-200); border-radius: 12px; }
  .lb-pk { position: relative; margin-top: -4px; padding-top: 8px; background: var(--white); border: 1px solid var(--gray-200); border-radius: 12px 12px 4px 4px; }
  .lb-pk:first-child { margin-top: 0; }
  .lb-pk::before { content: ""; position: absolute; top: 0; left: 50%; width: 36px; height: 5px; margin-left: -18px; border-radius: 0 0 5px 5px; background: var(--gray-200); }
  .lb-pk-row { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 2px 12px 6px; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; scroll-margin-top: calc(var(--site-h) + 56px); }
  .lb-pk-row:active { background: var(--gray-100); }
  .lb-pk-row:focus-visible { outline: 2px solid var(--navy); outline-offset: -2px; border-radius: 8px; }
  .lb-pk-tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .lb-pk-title { font-weight: 700; font-size: 0.9rem; line-height: 1.3; color: var(--navy); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lb-pk-lgu { font-size: 0.78rem; color: var(--gray-600); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lb-pk-row i { flex: none; font-size: 0.8rem; color: var(--navy); }
  /* Category index tabs on the page edge. */
  .lb-thumbs { position: fixed; right: 0; top: 136px; z-index: 30; display: flex; flex-direction: column; gap: 3px; max-height: calc(100dvh - 148px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .lb-thumbs::-webkit-scrollbar { display: none; }
  .lb-tab { flex: none; align-self: flex-end; display: flex; align-items: center; justify-content: flex-end; gap: 8px; width: 42px; height: 38px; padding: 0 9px 0 0; border: 1px solid var(--gold); border-right: 0; border-radius: 19px 0 0 19px; background: var(--gold-light); color: var(--navy); font-family: var(--font-heading); font-weight: 800; font-size: 0.74rem; white-space: nowrap; overflow: hidden; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform 150ms ease-out; }
  .lb-sub { flex: none; align-self: flex-end; width: 76px; height: 36px; padding: 0 6px 0 4px; margin-right: 0; border: 1px solid var(--gold); border-right: 0; border-radius: 15px 0 0 15px; background: var(--white); color: var(--navy); font-family: var(--font-heading); font-weight: 700; font-size: 0.6rem; letter-spacing: 0; text-align: center; white-space: nowrap; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform 150ms ease-out; }
  .lb-sub:active { transform: scale(0.97); }
  .lb-sub:focus-visible { outline: 2px solid var(--navy); outline-offset: -3px; }
  .lb-tab:active { transform: scale(0.97); }
  .lb-tab:focus-visible { outline: 2px solid var(--navy); outline-offset: -3px; }
  .lb-tab-nm { display: none; font-family: var(--font-body); font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
  .lb-tab[aria-pressed="true"] { width: min(210px, 62vw); justify-content: space-between; padding-left: 14px; background: var(--navy); border-color: var(--navy); color: var(--white); }
  .lb-tab[aria-pressed="true"] .lb-tab-nm { display: block; }
  @media (max-width: 767px) {
    .lb-main { padding-right: 82px; }
    .lb-pockets { margin: 0 6px 8px; padding: 8px 5px; }
    .lb-pk .lb-detail { margin: 0 4px 4px; padding: 0 10px 12px; }
    .lb:has(.lb-detail) .lb-main { padding-right: 52px; }
    .lb:has(.lb-detail) .lb-sub { display: none; }
    .lb-tab[aria-pressed="true"] { width: 42px; padding: 0 9px 0 0; justify-content: flex-end; }
    .lb-tab[aria-pressed="true"] .lb-tab-nm { display: none; }
  }
  .lb-more-wrap { display: flex; justify-content: center; padding: 12px 16px 16px; }
  .lb-left { font-weight: 600; color: var(--gray-600); font-variant-numeric: tabular-nums; }
  .lb-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .lb-field > span:first-child { font-size: 0.74rem; font-weight: 700; letter-spacing: 0.04em; color: var(--gray-600); }
  .lb-select { width: 100%; min-width: 0; min-height: 52px; padding: 0 10px; text-overflow: ellipsis; border: 2px solid var(--gray-200); border-radius: 12px; background: var(--white); font: inherit; font-size: 16px; color: var(--navy); }
  .lb-count { margin: 10px 0 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; font-size: 0.86rem; color: var(--gray-600); }
  .lb-muted { font-size: 0.84rem; color: var(--gray-600); margin: 0; }
  .lb-cat { padding: 0; overflow: clip; }
  .lb-cat-head { position: sticky; top: var(--site-h); z-index: 2; display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 16px; background: var(--navy); }
  .lb-cat-num { font-family: var(--font-heading); font-weight: 800; font-size: 0.8rem; color: var(--navy); background: var(--gold); border-radius: 5px; padding: 3px 8px; }
  .lb-cat-name { font-family: var(--font-heading); font-size: 1rem; font-weight: 800; color: var(--white); margin: 0; flex: 1 1 auto; min-width: 0; line-height: 1.25; }
  .lb-level { margin: 0; padding: 10px 16px; background: var(--gray-100); font-size: 0.78rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--navy); }
  .lb-level span { color: var(--gray-600); font-weight: 600; font-variant-numeric: tabular-nums; }
  .lb-list { list-style: none; margin: 0; padding: 0; }
  .lb-entry + .lb-entry { border-top: 1px solid var(--gray-100); }
  /* Winners read as a group: gold bar and tint; the Grand Winner is larger. */
  .lb-entry.lb-top1, .lb-entry.lb-top3 { background: rgba(200, 168, 75, 0.12); border-block: 1px solid var(--gold); }
  .lb-entry.lb-top1 { background: rgba(200, 168, 75, 0.2); border-block: 2px solid var(--gold); }
  .lb-top1 .lb-title { font-size: 1.15rem; }
  .lb-top1 .lb-row:active, .lb-top3 .lb-row:active { background: rgba(200, 168, 75, 0.25); }
  @media (min-width: 768px) {
    .lb-main { max-width: 960px; }
    .lb-list { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px; align-items: start; }
    .lb-entry, .lb-entry + .lb-entry { border: 1px solid var(--gray-200); border-radius: 12px; overflow: clip; }
    .lb-top1, .lb-top3 { grid-column: 1 / -1; }
    .lb-entry.lb-top3, .lb-entry + .lb-entry.lb-top3 { border: 1px solid var(--gold); }
    .lb-entry.lb-top1, .lb-entry + .lb-entry.lb-top1 { border: 2px solid var(--gold); }
    .lb-find { grid-template-columns: minmax(0, 1fr) 15rem; align-items: start; }
    .lb-pockets { margin: 0 12px 12px; }
    .lb-top1 .lb-title { font-size: 1.3rem; }
  }
  /* Phone: the title block, then the badge and rank, then the "Read full entry" cue. */
  .lb-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; row-gap: 4px; width: 100%; padding: 14px 16px; background: none; border: 0; text-align: left; cursor: pointer; font: inherit; color: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-row:active { background: var(--gray-100); }
  .lb-row:focus-visible, .lb-btn:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  @media (hover: hover) { .lb-row:hover { background: var(--gray-50, #fafafa); } }
  .lb-title { grid-column: 1 / -1; grid-row: 1; font-weight: 700; color: var(--navy); line-height: 1.3; overflow-wrap: anywhere; text-wrap: balance; }
  .lb-lgu { grid-column: 1 / -1; grid-row: 2; font-size: 0.82rem; color: var(--gray-600); }
  .lb-snip { grid-column: 1 / -1; grid-row: 4; margin-top: 4px; font-size: 0.88rem; line-height: 1.5; color: var(--text-body); overflow-wrap: anywhere; text-wrap: pretty; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .lb-badge { grid-column: 1 / -1; grid-row: 3; justify-self: start; margin-top: 4px; display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 0.76rem; font-weight: 700; }
  .lb-grand { background: var(--gold); color: var(--navy); box-shadow: inset 0 0 0 2px var(--navy); }
  .lb-win { background: var(--gold-light); color: var(--navy); }
  .lb-fin { background: var(--navy); color: var(--white); }
  .lb-out { background: var(--white); color: var(--gray-600); box-shadow: inset 0 0 0 1px var(--gray-200); }
  .lb-more { grid-column: 1 / -1; grid-row: 5; justify-self: start; margin-top: 4px; font-size: 0.82rem; font-weight: 700; color: var(--navy); text-decoration: underline; text-underline-offset: 0.2em; }
  /* Wide cards: status and the "Read full entry" cue sit top right beside the title, so the card loses two rows. On a phone the
     column is too narrow to share a line with the region, so they stack under it. */
  @media (min-width: 768px) {
    .lb-title { grid-column: 1; }
    .lb-lgu { grid-column: 1; }
    .lb-badge { grid-column: 2; grid-row: 1; justify-self: end; align-self: start; margin-top: 0; }
    .lb-snip { grid-row: 3; }
    .lb-more { grid-column: 2; grid-row: 2; justify-self: end; margin-top: 0; white-space: nowrap; }
  }
  .lb-skel { display: flex; flex-direction: column; gap: 18px; }
  .lb-skel-row { display: flex; flex-direction: column; gap: 8px; }
  .lb-skel-row span { height: 12px; border-radius: 6px; background: var(--gray-100); animation: lb-pulse 1.4s ease-in-out infinite; }
  .lb-skel-row span:nth-child(1) { width: 60%; height: 16px; }
  .lb-skel-row span:nth-child(3) { width: 85%; }
  @keyframes lb-pulse { 50% { opacity: 0.45; } }
  /* The open entry is its own white reading sheet inside the card: border + fill set it apart from the tinted row above. */
  .lb-detail { margin: 0 8px 8px; padding: 0 12px 14px; background: var(--white); border: 1px solid var(--gray-200); border-radius: 12px; }
  .lb-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 0 2px; }
  .lb-head-close { margin-left: auto; min-height: 44px; }
  .lb-fold { margin-top: 8px; }
  .lb-fold summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 0 12px; list-style: none; cursor: pointer; background: var(--gray-100); border: 1px solid var(--gray-200); border-radius: 10px; font-family: var(--font-heading); font-weight: 700; color: var(--navy); touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-fold summary::-webkit-details-marker { display: none; }
  .lb-fold summary:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  .lb-fold summary i { flex: none; font-size: 0.8rem; transition: transform 150ms ease-out; }
  .lb-fold[open] summary i { transform: rotate(180deg); }
  .lb-fold .lb-text { padding: 12px 2px 6px; }
  .lb-toggle { min-height: 44px; padding: 0 14px; font-size: 0.84rem; }
  .lb-h { font-family: var(--font-heading); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gray-600); margin: 14px 0 4px; }
  .lb-text { margin: 0; white-space: pre-line; line-height: 1.6; font-size: 1rem; max-width: 68ch; overflow-wrap: anywhere; }
  /* Phone: one column in reading order. Wide screens: text on the left at a readable measure, videos pinned beside it. */
  .lb-cols { display: block; }
  @media (min-width: 900px) {
    .lb-cols.lb-has-aside { display: grid; grid-template-columns: minmax(0, 68ch) minmax(260px, 1fr); grid-template-areas: "sum aside" "rest aside"; column-gap: 28px; align-items: start; }
    .lb-has-aside .lb-sum { grid-area: sum; }
    .lb-has-aside .lb-rest { grid-area: rest; }
    .lb-has-aside .lb-aside { grid-area: aside; position: sticky; top: calc(var(--site-h) + 72px); padding-top: 8px; }
    .lb-has-aside .lb-aside .lb-h { margin-top: 6px; }
    .lb-has-aside .lb-frame { max-width: none; }
  }
  .lb-video { margin-top: 8px; }
  .lb-frame { position: relative; aspect-ratio: 16 / 9; max-width: 640px; margin-bottom: 6px; }
  .lb-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: 8px; }
  .lb-poster { display: block; width: 100%; padding: 0; border: 0; border-radius: 8px; overflow: hidden; background: var(--navy); cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-poster img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .lb-poster:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  .lb-play { position: absolute; top: 50%; left: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px; display: grid; place-items: center; border-radius: 50%; background: var(--gold); color: var(--navy); font-size: 1.4rem; padding-left: 4px; transition: transform 150ms ease-out; }
  .lb-poster:active .lb-play { transform: scale(0.94); }
  .lb-close { width: 100%; margin-top: 20px; min-height: 44px; }
  .lb-top { align-self: center; }
  .lb-note { padding: 8px 16px 16px; color: var(--gray-600); }
  .lb-range { font-variant-numeric: tabular-nums; }
  /* Phone: numbers on top, Previous / Next page under them. Wide: Previous, numbers, Next page on one line. */
  .lb-pager { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.84rem; color: var(--gray-600); }
  .lb-pages { grid-column: 1 / -1; grid-row: 1; display: flex; justify-content: center; align-items: center; gap: 4px; margin: 0; padding: 0; list-style: none; font-variant-numeric: tabular-nums; }
  .lb-pg-prev { grid-row: 2; justify-self: start; }
  .lb-pg-next { grid-row: 2; justify-self: end; }
  .lb-pg { min-width: 40px; padding: 0 6px; }
  .lb-pg-prev, .lb-pg-next { white-space: nowrap; }
  .lb-pg-word { display: none; }
  .lb-pg[aria-current="page"] { background: var(--navy); border-color: var(--navy); color: var(--white); font-weight: 700; }
  .lb-gap { display: inline-block; min-width: 24px; text-align: center; }
  @media (min-width: 768px) {
    .lb-pager { grid-template-columns: auto 1fr auto; align-items: center; }
    .lb-pg-word { display: inline; }
    .lb-pages { grid-column: 2; grid-row: 1; }
    .lb-pg-prev { grid-column: 1; grid-row: 1; }
    .lb-pg-next { grid-column: 3; grid-row: 1; }
  }
  @media (prefers-reduced-motion: reduce) { .lb * { scroll-behavior: auto !important; animation: none !important; transition: none !important; } }
`
