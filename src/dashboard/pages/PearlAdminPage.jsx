import { useSearchParams } from 'react-router-dom'
import ScoringResultsPage from './ScoringResultsPage'
import FinalistRosterPage from './FinalistRosterPage'
import FinalsResultsPage from './FinalsResultsPage'
import ResultsAnnouncementPage from './ResultsAnnouncementPage'
import AssessorAdminPage from './AssessorAdminPage'
import AdjudicatorAdminPage from './AdjudicatorAdminPage'

// Judging order: Scoring -> Finalists -> Finals -> Announce (Announce checks the finals, so it comes
// after them). The two panels are set-up, not steps, so they sit last and unnumbered.
const TABS = [
  { key: 'scoring', label: '1 · Scoring Results', icon: 'fa-ranking-star', Body: ScoringResultsPage },
  { key: 'finalists', label: '2 · All Finalists', icon: 'fa-list-ol', Body: FinalistRosterPage },
  { key: 'finals', label: '3 · Finals Results', icon: 'fa-trophy', Body: FinalsResultsPage },
  { key: 'announce', label: '4 · Announce', icon: 'fa-bullhorn', Body: ResultsAnnouncementPage },
  { key: 'assessors', label: 'Assessors', icon: 'fa-user-check', Body: AssessorAdminPage },
  { key: 'adjudicators', label: 'Adjudicators', icon: 'fa-user-tie', Body: AdjudicatorAdminPage },
]

/**
 * The admin's one Pearl Awards page: the six judging screens as tabs. The tab lives in the URL
 * (?tab=finals), so a refresh or a shared link reopens the same one; an unknown tab falls back to
 * the first. Only the open tab is mounted, so each loads its data when opened, as it did as a page.
 */
export default function PearlAdminPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0]
  const pick = (key) => setParams(key === TABS[0].key ? {} : { tab: key }, { replace: true })

  return (
    <>
      <div className="dash-page-head">
        <div>
          <span className="dash-eyebrow">Admin</span>
          <h1 className="dash-h1">Pearl Awards</h1>
        </div>
      </div>

      <nav className="dash-tabs pa-tabs" role="tablist" aria-label="Pearl Awards">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === tab.key}
            className={`dash-tab${t.key === tab.key ? ' active' : ''}`}
            onClick={() => pick(t.key)}
          >
            <i className={`fas ${t.icon}`} aria-hidden="true" /> {t.label}
          </button>
        ))}
      </nav>

      <tab.Body key={tab.key} inTab />

      <style>{`
        .pa-tabs { margin-bottom: 4px; overflow-x: auto; }
        .pa-tabs .dash-tab { min-height: 44px; white-space: nowrap; }
      `}</style>
    </>
  )
}
