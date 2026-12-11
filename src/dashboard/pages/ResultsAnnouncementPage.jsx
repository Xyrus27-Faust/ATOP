import { useState } from 'react'
import { api } from '@/lib/apiClient'
import { useAsync } from '../useAsync'
import { Loading, ErrorState } from '../components/states'
import Modal from '../components/Modal'
import LibraryQr from '@/components/library/LibraryQr'

// The Philippines keeps no daylight saving, so Manila is always +08:00 and the picker's value can
// be pinned to it whatever timezone the admin's laptop is set to.
const MANILA = 'Asia/Manila'
const toInstant = (local) => `${local}:00+08:00`
const toLocalInput = (iso) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
const manila = (iso) => new Date(iso).toLocaleString('en-US', {
  timeZone: MANILA, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
})

const EFFECTS = [
  'Each entrant’s own entry shows Finalist or Eliminated.',
  'The public E-Library of entries and winners opens to anyone with its link.',
  'Score summaries can be emailed from Scoring Results.',
]

const CONFIRM = {
  now: { title: 'Announce the results now?', yes: 'Yes, announce', body: 'Every entrant will see whether they made the finals, and anyone with the E-Library link will see the entries and winners.' },
  schedule: { title: 'Schedule the announcement?', yes: 'Yes, schedule', body: 'At that time, every entrant will see whether they made the finals, and anyone with the E-Library link will see the entries and winners. Nothing changes before then.' },
  withdraw: { title: 'Withdraw the announcement?', yes: 'Yes, withdraw', body: 'Entrants go back to seeing “Validated” and the E-Library empties (a page already open elsewhere can keep showing for up to 5 minutes). Score summaries already emailed cannot be taken back.' },
}

/**
 * Sets AwardEdition.ResultsAnnouncedAt: the one moment that releases the judging outcome to
 * entrants, the Entries & Winners page and the score-summary send. A future time opens all three
 * by itself; null withdraws them. The API already existed (PUT /admin/finals/results-announcement);
 * until this page only a hand-made request could set it.
 */
// inTab: the Pearl Awards page already carries the heading, so the tab drops its own.
export default function ResultsAnnouncementPage({ inTab = false }) {
  const stateQ = useAsync(() => api.get('/admin/finals/results-announcement', { auth: true }), [])
  // Separate from the state above: a failure here only loses the warning, never the page.
  const pendingQ = useAsync(async () => {
    const { categories = [] } = await api.get('/award-categories/')
    const results = await Promise.all(categories.map((c) => api.get(`/admin/finals/${c.number}/results`, { auth: true })))
    return { total: categories.length, open: results.filter((r) => !r?.finalized).length }
  }, [])

  const [when, setWhen] = useState('')
  const [fieldError, setFieldError] = useState(null)
  const [asking, setAsking] = useState(null)   // 'now' | 'schedule' | 'withdraw'
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saved, setSaved] = useState(null)     // the response of the last save, shown over stateQ

  if (stateQ.loading) return <Loading />
  if (stateQ.error) return <ErrorState error={stateQ.error} onRetry={stateQ.reload} />

  const state = saved ?? stateQ.data
  const at = state?.announcedAt
  const status = !at ? 'none' : state.announced ? 'announced' : 'scheduled'

  function askSchedule() {
    if (!when) { setFieldError('Pick a date and time.'); return }
    if (new Date(toInstant(when)) <= new Date()) { setFieldError('Pick a time in the future, or use Announce now.'); return }
    setFieldError(null)
    setAsking('schedule')
  }

  async function confirm() {
    setSaving(true); setSaveError(null)
    // "Now" is a minute back: the server compares against its own clock, and a laptop a few seconds
    // ahead would otherwise save a moment that is still in the future and read as "Scheduled".
    const announcedAt = asking === 'now' ? new Date(Date.now() - 60_000).toISOString() : asking === 'schedule' ? toInstant(when) : null
    try {
      setSaved(await api.put('/admin/finals/results-announcement', { announcedAt }, { auth: true }))
      setAsking(null); setWhen('')
    } catch (e) {
      setSaveError(e?.message || 'We couldn’t save the announcement. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const c = asking && CONFIRM[asking]

  return (
    <>
      <div className="dash-page-head">
        <div>
          {!inTab && (
            <>
              <span className="dash-eyebrow">Admin · Pearl Awards</span>
              <h1 className="dash-h1">Announce results</h1>
            </>
          )}
          <p className="dash-sub">Choose when entrants see how they did. Times are Manila time.</p>
        </div>
      </div>

      <div className="dash-card dash-card-pad ra-card">
        <p className={`ra-status is-${status}`} role="status">
          <i className={`fas ${status === 'announced' ? 'fa-bullhorn' : status === 'scheduled' ? 'fa-clock' : 'fa-circle-pause'}`} aria-hidden="true" />
          {status === 'none' && 'Not announced yet'}
          {status === 'scheduled' && <>Scheduled: {manila(at)}</>}
          {status === 'announced' && <>Announced since {manila(at)}</>}
        </p>
        {status === 'scheduled' && <p className="ra-note">It opens by itself at that time.</p>}

        {status !== 'announced' && (
          <>
            <p className="ra-lead">When the results are announced:</p>
            <ul className="ra-effects">
              {EFFECTS.map((t) => <li key={t}><i className="fas fa-check" aria-hidden="true" /> {t}</li>)}
            </ul>
          </>
        )}

        {pendingQ.data?.open > 0 && (
          <div className="dash-banner tone-warn ra-gap">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" />
            <span>
              {pendingQ.data.open} of {pendingQ.data.total} categories are not finalized yet. Their entries will
              show as “Finalist” with no placement until they are.
            </span>
          </div>
        )}

        {status !== 'announced' && (
          <div className="ra-schedule">
            <label className="dash-label" htmlFor="ra-when">{status === 'scheduled' ? 'Change the time' : 'Date and time'}</label>
            <div className="ra-row">
              <input
                id="ra-when" type="datetime-local" className={`dash-input${fieldError ? ' has-error' : ''}`}
                value={when} min={toLocalInput(new Date().toISOString())}
                onChange={(e) => { setWhen(e.target.value); setFieldError(null) }}
                aria-invalid={!!fieldError} aria-describedby={fieldError ? 'ra-when-err' : undefined}
              />
              <button type="button" className="dash-btn" onClick={askSchedule}>Schedule</button>
            </div>
            {fieldError && <p id="ra-when-err" className="ra-err">{fieldError}</p>}
          </div>
        )}

        <div className="ra-actions">
          {status !== 'announced' && (
            <button type="button" className="dash-btn is-primary" onClick={() => setAsking('now')}>
              <i className="fas fa-bullhorn" aria-hidden="true" /> Announce now
            </button>
          )}
          {status !== 'none' && (
            <button type="button" className="dash-btn is-danger" onClick={() => setAsking('withdraw')}>
              {status === 'scheduled' ? 'Cancel announcement' : 'Withdraw'}
            </button>
          )}
        </div>
        {status === 'announced' && (
          <p className="ra-note">Withdrawing hides the results again. Score summaries already emailed cannot be taken back.</p>
        )}
      </div>

      <div className="dash-card dash-card-pad ra-card ra-qr">
        <p className="ra-lead">E-Library QR</p>
        <p className="ra-note">
          For the results slides and the certificates. It opens the E-Library, which stays empty until the
          results are announced.
        </p>
        <LibraryQr />
      </div>

      {c && (
        <Modal title={c.title} onClose={() => { if (!saving) { setAsking(null); setSaveError(null) } }}>
          <p className="ra-modal-body">
            {asking === 'schedule' && <b>{manila(toInstant(when))} (Manila). </b>}
            {c.body}
          </p>
          {saveError && <div className="dash-banner tone-error ra-gap" role="alert">{saveError}</div>}
          <div className="ra-modal-actions">
            <button type="button" className="dash-btn" disabled={saving} onClick={() => { setAsking(null); setSaveError(null) }}>Cancel</button>
            <button type="button" className={`dash-btn ${asking === 'withdraw' ? 'is-danger' : 'is-primary'}`} disabled={saving} onClick={confirm}>
              {saving ? 'Saving…' : c.yes}
            </button>
          </div>
        </Modal>
      )}

      <style>{`
        .ra-card { max-width: 640px; display: flex; flex-direction: column; gap: 14px; }
        .ra-status { display: flex; align-items: center; gap: 10px; font-family: var(--font-heading); font-weight: 800; font-size: 1.05rem; color: var(--navy); }
        .ra-status.is-scheduled i { color: var(--gold-dark); }
        .ra-status.is-announced i { color: #15803D; }
        .ra-status.is-none i { color: var(--gray-600); }
        .ra-note, .ra-lead { font-size: 0.92rem; color: var(--gray-600); line-height: 1.5; }
        .ra-lead { color: var(--navy); font-weight: 600; }
        .ra-effects { list-style: none; display: flex; flex-direction: column; gap: 6px; font-size: 0.92rem; line-height: 1.5; color: var(--gray-700, #374151); }
        .ra-effects i { color: #15803D; margin-right: 6px; }
        .ra-schedule { display: flex; flex-direction: column; gap: 7px; }
        .ra-row { display: flex; flex-direction: column; gap: 10px; }
        .ra-row .dash-input { font-size: 16px; min-height: 44px; }
        .ra-row .dash-btn, .ra-actions .dash-btn, .ra-modal-actions .dash-btn { min-height: 44px; }
        .ra-err { color: #B91C1C; font-size: 0.85rem; }
        .ra-actions { display: flex; flex-direction: column; gap: 10px; }
        .ra-modal-body { font-size: 0.95rem; line-height: 1.55; color: var(--navy); }
        .ra-modal-actions { display: flex; flex-direction: column-reverse; gap: 10px; margin-top: 18px; }
        .ra-gap { margin-top: 4px; }
        .ra-qr { margin-top: 16px; }
        @media (min-width: 640px) {
          .ra-row, .ra-actions { flex-direction: row; align-items: center; }
          .ra-row .dash-input { flex: 1 1 auto; }
          .ra-modal-actions { flex-direction: row; justify-content: flex-end; }
        }
      `}</style>
    </>
  )
}
