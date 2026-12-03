import { useMemo, useRef, useState } from 'react'
import { api } from '@/lib/apiClient'
import { useAsync } from '../useAsync'
import { Loading, ErrorState } from '../components/states'
import Pager from '../components/Pager'
import { pageOf } from '../paging'
import { bracketLabel, isWebLink, labelFor, placementMeta, REGIONS, videoEmbed } from '@/lib/pearlAwards'

// The entries and winners repository (ATOP, 2026-12-02): every judged entry of the edition with its
// narratives and videos, open to any signed-in user once results are announced. The API sends no
// score, rank or contact, so there is nothing here to hide.

// Winners first in each category, then finalists, then everyone else by title.
const PLACE_ORDER = ['GrandWinner', 'FirstRunnerUp', 'SecondRunnerUp', 'Finalist']
const placeRank = (p) => (p ? PLACE_ORDER.indexOf(p) : PLACE_ORDER.length)

function EntryDetail({ id, onClose }) {
  const { loading, error, data, reload } = useAsync(() => api.get(`/award-repository/${id}`, { auth: true }), [id])
  if (loading) return <Loading />
  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div className="rp-detail">
      {data.executiveSummary && (
        <>
          <h4 className="rp-h">Executive summary</h4>
          <p className="rp-text">{data.executiveSummary}</p>
        </>
      )}
      {data.narratives.map((n) => (
        <div key={n.criterion}>
          <h4 className="rp-h">{n.criterion}</h4>
          <p className="rp-text">{n.text}</p>
        </div>
      ))}
      {data.videos.length > 0 && <h4 className="rp-h">Videos</h4>}
      {data.videos.filter((v) => isWebLink(v.url)).map((v) => {
        const embed = videoEmbed(v.url)
        return (
          <div key={v.label} className="rp-video">
            {embed && (
              <div className="rp-frame">
                <iframe src={embed.embedUrl} title={v.label} allowFullScreen loading="lazy" />
              </div>
            )}
            <a href={v.url} target="_blank" rel="noopener noreferrer">
              <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> {v.label}
            </a>
          </div>
        )
      })}
      {!data.executiveSummary && data.narratives.length === 0 && data.videos.length === 0 && (
        <p className="rp-muted">This entry has no narrative or video to show.</p>
      )}
      {/* A long entry is closed from its end too, not only from the row at its top. */}
      <button type="button" className="dash-btn rp-close" onClick={onClose}>
        <i className="fas fa-chevron-up" aria-hidden="true" /> Close entry
      </button>
    </div>
  )
}

function EntryRow({ e }) {
  const [open, setOpen] = useState(false)
  const row = useRef(null)
  const place = e.placement && placementMeta(e.placement)
  const close = () => {
    setOpen(false)
    row.current?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <li className="rp-entry">
      <button ref={row} type="button" className="rp-row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="rp-body">
          <span className="rp-title">{e.title}</span>
          <span className="rp-lgu">
            {e.lguName} · {labelFor(REGIONS, e.region)}
          </span>
        </span>
        {/* Each LGU level is its own bracket, so a category has a Grand Winner per bracket: name it. */}
        {place && (
          <span className={`dash-badge tone-${place.tone}`}>
            <i className={`fas ${place.icon}`} aria-hidden="true" /> {place.short} · {bracketLabel(e.bracket)}
          </span>
        )}
        <i className={`fas fa-chevron-${open ? 'up' : 'down'} rp-chev`} aria-hidden="true" />
      </button>
      {open && <EntryDetail id={e.id} onClose={close} />}
    </li>
  )
}

const entriesLabel = (n) => `${n} entr${n === 1 ? 'y' : 'ies'}`

// One page of a search, back into category cards (the list is already in category order).
function groupByCategory(rows) {
  const groups = []
  for (const e of rows) {
    if (groups.at(-1)?.number !== e.categoryNumber) groups.push({ number: e.categoryNumber, name: e.categoryName, entries: [] })
    groups.at(-1).entries.push(e)
  }
  return groups
}

export default function RepositoryPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [at, setAt] = useState({ key: '', page: 1 })
  const top = useRef(null)
  const { loading, error, data, reload } = useAsync(() => api.get('/award-repository/', { auth: true }), [])

  const all = data?.entries
  const categories = useMemo(() => {
    const byNumber = new Map()
    for (const e of all || []) {
      if (!byNumber.has(e.categoryNumber)) byNumber.set(e.categoryNumber, { number: e.categoryNumber, name: e.categoryName, entries: [] })
      byNumber.get(e.categoryNumber).entries.push(e)
    }
    for (const c of byNumber.values()) c.entries.sort((a, b) => placeRank(a.placement) - placeRank(b.placement) || a.title.localeCompare(b.title))
    return [...byNumber.values()].sort((a, b) => a.number - b.number)
  }, [all])

  const q = query.trim().toLowerCase()
  const filtering = Boolean(q || category)
  const matches = categories
    .filter((c) => !category || String(c.number) === category)
    .flatMap((c) => c.entries.filter((e) => !q || e.title.toLowerCase().includes(q) || e.lguName.toLowerCase().includes(q)))

  // Unfiltered, every category shows only its placed entries (winners, else finalists) with a way into
  // the rest: all 600+ entries at once is too long to scan. A search or a category is paged at 50.
  const pageKey = `${category}|${q}`
  const paged = filtering ? pageOf(matches, at, pageKey) : null
  const shown = filtering
    ? groupByCategory(paged.rows)
    : categories.map((c) => ({ ...c, total: c.entries.length, entries: c.entries.filter((e) => e.placement) }))
  const turn = (page) => {
    setAt({ key: pageKey, page })
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const clear = () => {
    setQuery('')
    setCategory('')
  }

  return (
    <>
      <div className="dash-page-head">
        <div>
          <span className="dash-eyebrow">Pearl Awards{data?.editionYear ? ` · ${data.editionYear}` : ''}</span>
          <h1 className="dash-h1">Entries &amp; winners</h1>
          <p className="dash-sub">Every judged entry with its narratives and videos, and the winners of each category.</p>
        </div>
      </div>

      {loading ? <Loading /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.announced ? (
        <div className="dash-card rp-empty">
          <i className="fas fa-hourglass-half" aria-hidden="true" />
          <p>The entries and winners will be posted here once the results are announced.</p>
        </div>
      ) : (
        <>
          <div ref={top} className="dash-card rp-bar">
            <input
              type="search"
              className="dash-input rp-search"
              placeholder="Find a title or LGU…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filter entries by title or LGU"
            />
            <select className="dash-select rp-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.number} value={c.number}>C{c.number} · {c.name}</option>)}
            </select>
          </div>

          {all.length === 0 ? (
            <p className="rp-muted">No judged entries yet.</p>
          ) : shown.length === 0 && (
            <div className="dash-card rp-empty">
              <p>No entry matches {q ? <>“{query.trim()}”</> : 'this filter'}.</p>
              <button type="button" className="dash-btn" onClick={clear}>Clear filters</button>
            </div>
          )}

          {shown.map((c) => (
            <section key={c.number} className="dash-card rp-cat">
              <header className="rp-cat-head">
                <span className="rp-cat-num">C{c.number}</span>
                <h2 className="rp-cat-name">{c.name}</h2>
                {!filtering && <span className="rp-muted rp-count">{entriesLabel(c.total)}</span>}
              </header>
              {c.entries.length > 0 ? (
                <ul className="rp-list">{c.entries.map((e) => <EntryRow key={e.id} e={e} />)}</ul>
              ) : (
                <p className="rp-muted rp-none">No finalist in this category.</p>
              )}
              {!filtering && (
                <button type="button" className="rp-all" onClick={() => setCategory(String(c.number))}>
                  See all {entriesLabel(c.total)} <i className="fas fa-arrow-right" aria-hidden="true" />
                </button>
              )}
            </section>
          ))}
          {filtering && <Pager paged={paged} onPage={turn} />}
        </>
      )}

      <style>{`
        .rp-empty { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 20px; color: var(--gray-600); }
        .rp-empty p { margin: 0; flex: 1 1 auto; }
        .rp-bar { display: flex; flex-direction: column; gap: 10px; padding: 14px; margin-bottom: 16px; }
        /* A select is as wide as its longest option; long category names would push the page sideways. */
        .rp-search, .rp-select { width: 100%; min-width: 0; }
        @media (min-width: 640px) { .rp-bar { flex-direction: row; } .rp-search { flex: 1 1 auto; } .rp-select { max-width: 320px; } }
        .rp-muted { font-size: 0.84rem; color: var(--gray-600); margin: 0; }
        .rp-cat { padding: 0; margin-bottom: 16px; overflow: hidden; }
        .rp-cat-head { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--gray-200); background: var(--gray-50, #fafafa); }
        .rp-cat-num { font-family: var(--font-heading); font-weight: 800; font-size: 0.8rem; color: var(--white); background: var(--navy); border-radius: 5px; padding: 3px 8px; }
        .rp-cat-name { font-family: var(--font-heading); font-size: 1rem; font-weight: 700; color: var(--navy); margin: 0; flex: 1 1 auto; min-width: 0; }
        .rp-count { white-space: nowrap; }
        .rp-list { list-style: none; margin: 0; padding: 0; }
        .rp-entry + .rp-entry { border-top: 1px solid var(--gray-100); }
        /* Phone: title + chevron on top, the badge under the title. Wider: one line. */
        .rp-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 10px; width: 100%; padding: 12px 16px; background: none; border: 0; text-align: left; cursor: pointer; }
        .rp-row > .dash-badge { grid-column: 1; grid-row: 2; justify-self: start; }
        .rp-chev { grid-column: 2; grid-row: 1; }
        @media (min-width: 640px) { .rp-row { grid-template-columns: minmax(0, 1fr) auto auto; } .rp-row > .dash-badge { grid-column: 2; grid-row: 1; } .rp-chev { grid-column: 3; } }
        @media (hover: hover) { .rp-row:hover, .rp-all:hover { background: var(--gray-50, #fafafa); } }
        .rp-all { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 44px; padding: 10px 16px; background: none; border: 0; border-top: 1px solid var(--gray-100); font-family: var(--font-heading); font-weight: 700; font-size: 0.84rem; color: var(--navy); cursor: pointer; }
        .rp-none { padding: 12px 16px; }
        .rp-close { margin-top: 16px; }
        .rp-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .rp-title { font-weight: 600; color: var(--navy); }
        .rp-lgu { font-size: 0.82rem; color: var(--gray-600); }
        .rp-chev { color: var(--gray-600); font-size: 0.8rem; }
        .rp-detail { padding: 4px 16px 16px; }
        .rp-h { font-family: var(--font-heading); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--gray-600); margin: 14px 0 4px; }
        .rp-text { margin: 0; white-space: pre-line; line-height: 1.55; overflow-wrap: anywhere; }
        .rp-video { margin-top: 8px; }
        .rp-frame { position: relative; aspect-ratio: 16 / 9; max-width: 640px; margin-bottom: 6px; }
        .rp-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: 8px; }
      `}</style>
    </>
  )
}
