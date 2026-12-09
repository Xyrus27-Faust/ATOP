import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAsync } from '@/dashboard/useAsync'
import { pageOf, PAGE_SIZE } from '@/dashboard/paging'
import { getLibrary, getLibraryEntry } from '@/lib/library'
import { bracketLabel, bracketRank, isWebLink, labelFor, placementMeta, REGIONS, videoEmbed } from '@/lib/pearlAwards'

/**
 * The e-library (ATOP, 2026-12-09): every judged entry of the edition, by category and then LGU level,
 * with its executive summary and its place in that level. The page the QR on a certificate and on the
 * results slides opens.
 *
 * <p>Public and read-only. The API sends no score, vote or contact, so there is nothing to hide here.</p>
 */

// Winners first in a bracket, then the other finalists, then the rest who took part; each by place.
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

// One page of rows back into category → level groups (the list is already in that order).
function group(rows) {
  const cats = []
  for (const e of rows) {
    let cat = cats.at(-1)
    if (cat?.number !== e.categoryNumber) {
      cat = { number: e.categoryNumber, name: e.categoryName, levels: [] }
      cats.push(cat)
    }
    if (cat.levels.at(-1)?.bracket !== e.bracket) cat.levels.push({ bracket: e.bracket, size: e.bracketSize, entries: [] })
    cat.levels.at(-1).entries.push(e)
  }
  return cats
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

function EntryDetail({ id, title, onClose }) {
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
      <div className="lb-bar">
        <span className="lb-bar-title">{title}</span>
        <button type="button" className="lb-btn lb-bar-close" onClick={onClose}>
          <i className="fas fa-xmark" aria-hidden="true" /> Close
        </button>
      </div>
      {keys.length > 1 && (
        <div className="lb-tools">
          <button type="button" className="lb-btn lb-toggle" onClick={() => setOpenSet(allOpen ? new Set() : new Set(keys))}>
            <i className={`fas fa-angles-${allOpen ? 'up' : 'down'}`} aria-hidden="true" /> {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
      )}
      {data.executiveSummary && (
        <Fold id="summary" title="Executive summary" open={open} setOpen={setOpen}>
          <p className="lb-text">{data.executiveSummary}</p>
        </Fold>
      )}
      {videos.length > 0 && <h4 className="lb-h">Videos</h4>}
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
      {data.narratives.map((n) => (
        <Fold key={n.criterion} id={n.criterion} title={n.criterion} open={open} setOpen={setOpen}>
          <p className="lb-text">{n.text}</p>
        </Fold>
      ))}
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
        <span className="lb-body">
          <span className="lb-title"><Hl text={e.title} words={words} /></span>
          <span className="lb-lgu"><Hl text={`${e.lguName} · ${regionName(e.region)}`} words={words} /></span>
          {!open && e.summary && <span className="lb-snip">{e.summary}</span>}
        </span>
        <span className="lb-meta">
          <span className={`lb-badge lb-${badge.tone}`}>
            <i className={`fas ${badge.icon}`} aria-hidden="true" /> {badge.text}
          </span>
          {e.rank != null && <span className="lb-rank">Rank {e.rank} of {e.bracketSize}</span>}
        </span>
        <span className="lb-more">
          {open ? 'Hide entry' : 'Read full entry'} <i className={`fas fa-chevron-${open ? 'up' : 'down'}`} aria-hidden="true" />
        </span>
      </button>
      {open && <EntryDetail id={e.id} title={e.title} onClose={close} />}
    </li>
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
  const matches = sorted.filter((e) =>
    (!category || String(e.categoryNumber) === category)
    && (!level || e.bracket === level)
    && tokens.every((t) => haystacks.get(e.id).includes(t)))

  const pageKey = `${category}|${level}|${q}`
  const paged = pageOf(matches, { key: pageKey, page: urlPage }, pageKey)
  const turn = (page) => {
    change({ page: page > 1 ? String(page) : '' }, { replace: false })
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const clear = () => setParams({}, { replace: true })

  return (
    <>
      <section ref={top} className="lb-card lb-intro">
        <h1 className="lb-h1">{data.editionYear ? `${data.editionYear} entries and winners` : 'Entries and winners'}</h1>
        <p className="lb-lead">
          Tap an entry to read it in full.
        </p>
        <label className="lb-search">
          <i className="fas fa-magnifying-glass" aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            placeholder="Search your LGU or entry name"
            aria-label="Search by LGU, entry name, region or category"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="lb-x" aria-label="Clear search" onClick={() => setQuery('')}>
              <i className="fas fa-xmark" aria-hidden="true" />
            </button>
          )}
        </label>
        <div className="lb-filters">
          <label className="lb-field"><span>Category</span>
          <select className="lb-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.number} value={c.number}>C{c.number} · {c.name}</option>)}
          </select></label>
          <label className="lb-field"><span>LGU level</span>
          <select className="lb-select" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Filter by LGU level">
            <option value="">All levels</option>
            {levels.map((l) => <option key={l} value={l}>{bracketLabel(l)}</option>)}
          </select></label>
        </div>
        <p className="lb-count" aria-live="polite">{entriesLabel(matches.length)}{q && <> for &ldquo;{query.trim()}&rdquo;</>}</p>
      </section>

      {matches.length === 0 && (
        <div className="lb-card lb-state">
          <p>{data.entries.length === 0 ? 'No judged entries yet.' : 'No entry matches this search.'}</p>
          {data.entries.length > 0 && <button type="button" className="lb-btn" onClick={clear}>Clear filters</button>}
        </div>
      )}

      {group(paged.rows).map((c) => (
        <section key={c.number} className="lb-card lb-cat">
          <header className="lb-cat-head">
            <span className="lb-cat-num">C{c.number}</span>
            <h2 className="lb-cat-name">{c.name}</h2>
          </header>
          {c.levels.map((l) => (
            <div key={l.bracket}>
              <h3 className="lb-level">{bracketLabel(l.bracket)} <span>· {entriesLabel(l.size)}</span></h3>
              <ul className="lb-list">{l.entries.map((e) => <EntryCard key={e.id} e={e} words={words} />)}</ul>
            </div>
          ))}
        </section>
      ))}

      {paged.pages > 1 && (
        <nav className="lb-pager" aria-label="Pages">
          <button type="button" className="lb-btn" disabled={paged.page <= 1} onClick={() => turn(paged.page - 1)}>
            <i className="fas fa-chevron-left" aria-hidden="true" /> Previous
          </button>
          <span className="lb-range">
            {paged.from + 1}&ndash;{Math.min(paged.from + PAGE_SIZE, paged.total)} of {paged.total}
          </span>
          <button type="button" className="lb-btn" disabled={paged.page >= paged.pages} onClick={() => turn(paged.page + 1)}>
            Next <i className="fas fa-chevron-right" aria-hidden="true" />
          </button>
        </nav>
      )}

      {matches.length > PAGE_SIZE && (
        <button type="button" className="lb-btn lb-top" onClick={() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <i className="fas fa-arrow-up" aria-hidden="true" /> Back to search
        </button>
      )}
    </>
  )
}

export default function LibraryPage() {
  const { loading, error, data, reload } = useAsync(getLibrary, [])
  useEffect(() => {
    const prev = document.title
    document.title = 'E-Library · ATOP Pearl Awards'
    return () => { document.title = prev }
  }, [])

  return (
    <div className="lb">
      <header className="lb-head">
        <img src="/Untitled.png" alt="ATOP" className="lb-logo" />
        <div className="lb-head-text">
          <span className="lb-event">ATOP Pearl Awards</span>
          <span className="lb-sub">E-Library</span>
        </div>
      </header>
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
  )
}

const CSS = `
  .lb { min-height: 100dvh; background: var(--off-white); color: var(--text-body); font-family: var(--font-body); }
  .lb-head {
    display: flex; align-items: center; gap: 12px; padding: 10px 16px;
    background: var(--navy); color: var(--white);
  }
  .lb-logo { width: 36px; height: 36px; object-fit: contain; border-radius: 8px; background: var(--white); padding: 3px; }
  .lb-head-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .lb-event { font-family: var(--font-heading); font-weight: 700; font-size: 0.92rem; line-height: 1.2; }
  .lb-sub { font-size: 0.76rem; color: rgba(255, 255, 255, 0.7); }
  .lb-main { max-width: 760px; margin: 12px auto 0; padding: 0 16px calc(48px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 12px; }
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
  .lb-lead { margin: 6px 0 12px; text-wrap: pretty; font-size: 0.96rem; line-height: 1.55; }
  .lb-search {
    display: flex; align-items: center; gap: 10px; border: 2px solid var(--gray-200); border-radius: 12px;
    padding: 0 14px; background: var(--white); color: var(--gray-600);
  }
  .lb-search input::-webkit-search-cancel-button { display: none; }
  .lb-x { flex: none; width: 44px; height: 44px; margin-right: -14px; border: 0; background: none; color: var(--gray-600); font-size: 1rem; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-x:active { color: var(--navy); }
  .lb-x:focus-visible { outline: 2px solid var(--navy); outline-offset: -4px; border-radius: 12px; }
  .lb mark { background: rgba(200, 168, 75, 0.45); color: inherit; border-radius: 3px; padding: 0 1px; }
  .lb-search:focus-within { border-color: var(--navy-light); box-shadow: 0 0 0 3px rgba(200, 168, 75, 0.35); }
  .lb-search input { flex: 1; min-width: 0; border: 0; outline: none; padding: 12px 0; font: inherit; font-size: 16px; color: var(--navy); background: transparent; }
  .lb-filters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
  .lb-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .lb-field > span { font-size: 0.74rem; font-weight: 700; letter-spacing: 0.04em; color: var(--gray-600); }
  .lb-select { width: 100%; min-width: 0; min-height: 44px; padding: 0 10px; text-overflow: ellipsis; border: 2px solid var(--gray-200); border-radius: 12px; background: var(--white); font: inherit; font-size: 16px; color: var(--navy); }
  .lb-count { margin: 10px 0 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; font-size: 0.86rem; color: var(--gray-600); }
  .lb-muted { font-size: 0.84rem; color: var(--gray-600); margin: 0; }
  .lb-cat { padding: 0; overflow: clip; }
  .lb-cat-head { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 16px; background: var(--navy); }
  .lb-cat-num { font-family: var(--font-heading); font-weight: 800; font-size: 0.8rem; color: var(--navy); background: var(--gold); border-radius: 5px; padding: 3px 8px; }
  .lb-cat-name { font-family: var(--font-heading); font-size: 1rem; font-weight: 800; color: var(--white); margin: 0; flex: 1 1 auto; min-width: 0; line-height: 1.25; }
  .lb-level { margin: 0; padding: 10px 16px; background: var(--gray-100); font-size: 0.78rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--navy); }
  .lb-level span { color: var(--gray-600); font-weight: 600; font-variant-numeric: tabular-nums; }
  .lb-list { list-style: none; margin: 0; padding: 0; }
  .lb-entry + .lb-entry { border-top: 1px solid var(--gray-100); }
  /* Winners read as a group: gold bar and tint; the Grand Winner is larger. */
  .lb-top1, .lb-top3 { background: rgba(200, 168, 75, 0.12); box-shadow: inset 5px 0 0 var(--gold); }
  .lb-top1 { background: rgba(200, 168, 75, 0.2); box-shadow: inset 6px 0 0 var(--navy), inset 12px 0 0 var(--gold); }
  .lb-top1 .lb-title { font-size: 1.15rem; }
  .lb-top1 .lb-row, .lb-top3 .lb-row { padding-left: 22px; }
  .lb-top1 .lb-row { padding-left: 28px; }
  .lb-top1 .lb-row:active, .lb-top3 .lb-row:active { background: rgba(200, 168, 75, 0.25); }
  @media (min-width: 768px) {
    .lb-main { max-width: 960px; }
    .lb-list { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px; align-items: start; }
    .lb-entry, .lb-entry + .lb-entry { border: 1px solid var(--gray-200); border-radius: 12px; overflow: clip; }
    .lb-top1, .lb-top3 { grid-column: 1 / -1; }
    .lb-top1 .lb-title { font-size: 1.3rem; }
  }
  /* Phone: the title block, then the badge and rank, then the "Read full entry" cue. */
  .lb-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; width: 100%; padding: 14px 16px; background: none; border: 0; text-align: left; cursor: pointer; font: inherit; color: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-row:active { background: var(--gray-100); }
  .lb-row:focus-visible, .lb-btn:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  .lb-body { display: flex; flex-direction: column; gap: 3px; min-width: 0; grid-column: 1; grid-row: 1; }
  .lb-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; grid-column: 1; grid-row: 2; }
  @media (hover: hover) { .lb-row:hover { background: var(--gray-50, #fafafa); } }
  .lb-title { font-weight: 700; color: var(--navy); line-height: 1.3; overflow-wrap: anywhere; text-wrap: balance; }
  .lb-lgu { font-size: 0.82rem; color: var(--gray-600); }
  .lb-snip { margin-top: 4px; font-size: 0.88rem; line-height: 1.5; color: var(--text-body); overflow-wrap: anywhere; text-wrap: pretty; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .lb-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 0.76rem; font-weight: 700; }
  .lb-grand { background: var(--gold); color: var(--navy); box-shadow: inset 0 0 0 2px var(--navy); }
  .lb-win { background: var(--gold-light); color: var(--navy); }
  .lb-fin { background: var(--navy); color: var(--white); }
  .lb-out { background: var(--white); color: var(--gray-600); box-shadow: inset 0 0 0 1px var(--gray-200); }
  .lb-more { grid-row: 3; justify-self: start; font-size: 0.82rem; font-weight: 700; color: var(--navy); text-decoration: underline; text-underline-offset: 0.2em; }
  .lb-skel { display: flex; flex-direction: column; gap: 18px; }
  .lb-skel-row { display: flex; flex-direction: column; gap: 8px; }
  .lb-skel-row span { height: 12px; border-radius: 6px; background: var(--gray-100); animation: lb-pulse 1.4s ease-in-out infinite; }
  .lb-skel-row span:nth-child(1) { width: 60%; height: 16px; }
  .lb-skel-row span:nth-child(3) { width: 85%; }
  @keyframes lb-pulse { 50% { opacity: 0.45; } }
  .lb-rank { font-size: 0.88rem; font-weight: 700; color: var(--navy); font-variant-numeric: tabular-nums; }
  .lb-detail { padding: 0 16px 16px; }
  .lb-top1 .lb-detail { padding-left: 28px; }
  .lb-top3 .lb-detail { padding-left: 22px; }
  .lb-top1 .lb-bar { margin-left: -28px; padding-left: 28px; }
  .lb-top3 .lb-bar { margin-left: -22px; padding-left: 22px; }
  .lb-bar { position: sticky; top: 56px; z-index: 1; display: flex; align-items: center; gap: 10px; margin: 0 -16px; padding: 6px 16px; background: var(--white); border-bottom: 1px solid var(--gray-200); }
  .lb-bar-title { flex: 1; min-width: 0; font-weight: 700; color: var(--navy); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lb-bar-close { flex: none; }
  .lb-fold { border-bottom: 1px solid var(--gray-200); }
  .lb-fold summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; list-style: none; cursor: pointer; font-family: var(--font-heading); font-weight: 700; color: var(--navy); touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-fold summary::-webkit-details-marker { display: none; }
  .lb-fold summary:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  .lb-fold summary i { flex: none; font-size: 0.8rem; transition: transform 150ms ease-out; }
  .lb-fold[open] summary i { transform: rotate(180deg); }
  .lb-fold .lb-text { padding-bottom: 16px; }
  .lb-tools { display: flex; justify-content: flex-end; margin: 10px 0 4px; }
  .lb-toggle { min-height: 40px; padding: 0 14px; font-size: 0.84rem; }
  .lb-h { font-family: var(--font-heading); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gray-600); margin: 14px 0 4px; }
  .lb-text { margin: 0; white-space: pre-line; line-height: 1.6; font-size: 1rem; max-width: 68ch; overflow-wrap: anywhere; }
  .lb-video { margin-top: 8px; }
  .lb-frame { position: relative; aspect-ratio: 16 / 9; max-width: 640px; margin-bottom: 6px; }
  .lb-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: 8px; }
  .lb-poster { display: block; width: 100%; padding: 0; border: 0; border-radius: 8px; overflow: hidden; background: var(--navy); cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .lb-poster img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .lb-poster:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
  .lb-play { position: absolute; top: 50%; left: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px; display: grid; place-items: center; border-radius: 50%; background: var(--gold); color: var(--navy); font-size: 1.4rem; padding-left: 4px; transition: transform 150ms ease-out; }
  .lb-poster:active .lb-play { transform: scale(0.94); }
  .lb-close { width: 100%; margin-top: 28px; }
  .lb-top { align-self: center; }
  .lb-note { padding: 8px 16px 16px; color: var(--gray-600); }
  .lb-range { font-variant-numeric: tabular-nums; }
  .lb-pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 0.84rem; color: var(--gray-600); }
  @media (prefers-reduced-motion: reduce) { .lb * { scroll-behavior: auto !important; animation: none !important; transition: none !important; } }
`
