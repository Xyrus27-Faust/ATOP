import { Routes, Route, Navigate } from 'react-router-dom'
import App from './App'
import LoginPage from './components/auth/LoginPage'
import RegisterPage from './components/auth/RegisterPage'
import VerifyEmailPage from './components/auth/VerifyEmailPage'
import ForgotPasswordPage from './components/auth/ForgotPasswordPage'
import ResetPasswordPage from './components/auth/ResetPasswordPage'
import ProtectedRoute from './auth/ProtectedRoute'
import ApplicantRoute from './auth/ApplicantRoute'
import AdminRoute from './auth/AdminRoute'
import RegistrationsAdminRoute from './auth/RegistrationsAdminRoute'
import CheckInAdminRoute from './auth/CheckInAdminRoute'
import RegionalRepRoute from './auth/RegionalRepRoute'
import DashboardLayout from './dashboard/DashboardLayout'
import SubmissionLayout, { ConventionLayout } from './dashboard/SubmissionLayout'
import OverviewPage from './dashboard/pages/OverviewPage'
import EntriesListPage from './dashboard/pages/EntriesListPage'
import NewEntryPage from './dashboard/pages/NewEntryPage'
import EntryEditorPage from './dashboard/pages/EntryEditorPage'
import ProfilePage from './dashboard/pages/ProfilePage'
import ReviewQueuePage from './dashboard/pages/ReviewQueuePage'
import ReviewEntryPage from './dashboard/pages/ReviewEntryPage'
import SummaryPage from './dashboard/pages/SummaryPage'
import ReviewerAdminPage from './dashboard/pages/ReviewerAdminPage'
import AdminAccessPage from './dashboard/pages/AdminAccessPage'
import ScoringQueuePage from './dashboard/pages/ScoringQueuePage'
import ScoringEntryPage from './dashboard/pages/ScoringEntryPage'
import FinalsQueuePage from './dashboard/pages/FinalsQueuePage'
import FinalsBracketPage from './dashboard/pages/FinalsBracketPage'
import RegistrationAdminsPage from './dashboard/pages/RegistrationAdminsPage'
import ConventionPage from './dashboard/pages/ConventionPage'
import NewRegistrationPage from './dashboard/pages/NewRegistrationPage'
import RegistrationDetailPage from './dashboard/pages/RegistrationDetailPage'
import TourPickerPage from './dashboard/pages/TourPickerPage'
import AdminRegistrationsPage from './dashboard/pages/AdminRegistrationsPage'
import AdminTalliesPage from './dashboard/pages/AdminTalliesPage'
import AdminRegistrationDetailPage from './dashboard/pages/AdminRegistrationDetailPage'
import RegionalDelegatesPage from './dashboard/pages/RegionalDelegatesPage'
import RegionalAllocationsPage from './dashboard/pages/RegionalAllocationsPage'
import MarshalRoute from './auth/MarshalRoute'
import ScanPage from './dashboard/pages/ScanPage'
import TourScanPage from './dashboard/pages/TourScanPage'
import CheckInPage from './dashboard/pages/CheckInPage'
import { OldCheckpoints, OldCheckpoint, OldStaff } from './dashboard/pages/CheckInRedirects'
import NewCheckpointPage from './dashboard/pages/NewCheckpointPage'
import CheckpointDetailPage from './dashboard/pages/CheckpointDetailPage'
import PassPage from './components/pass/PassPage'
import EvaluationPage from './components/evaluation/EvaluationPage'
import AdminEvaluationPage from './dashboard/pages/AdminEvaluationPage'
import PearlAdminPage from './dashboard/pages/PearlAdminPage'
import RosterPage from './components/roster/RosterPage'
import LibraryPage from './components/library/LibraryPage'

// Auth pages are real routes (the emailed links point at /verify-email and
// /reset-password). The authenticated dashboard lives under /dashboard, guarded
// by ProtectedRoute and framed by DashboardLayout. The existing marketing SPA
// stays untouched under the /* catch-all with its own currentPage navigation.
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      {/* The reset email links here. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* A delegate's live pass. Public: delegates have no accounts, and the signed link is the key. */}
      <Route path="/pass/:token" element={<PassPage />} />
      {/* The post-convention evaluation. Public: the ID NO, an email on the record and a mailed code are the key. */}
      <Route path="/evaluation" element={<EvaluationPage />} />
      {/* The convention roster — the Certificate of Appearance's QR opens it. Public: names and LGUs only. */}
      <Route path="/roster" element={<RosterPage />} />
      {/* The e-library of the year's entries and winners — the QR on a certificate and on the results slides opens it. Public: summaries, places and narratives, no scores. */}
      <Route path="/library" element={<LibraryPage />} />

      <Route element={<ProtectedRoute />}>
        {/* Scoring an entry is a focused, full-screen task (its own shell, no dashboard
            chrome) — opened in a new tab from the scoring queue. Role-gated in-page. */}
        <Route path="/scoring/:id" element={<ScoringEntryPage />} />

        {/* Ranking a bracket's finalists is likewise a focused, full-screen task — the adjudicator
            orders the whole field in one sitting, so it gets its own shell. Role-gated in-page. */}
        <Route path="/finals/:categoryNumber/:bracket" element={<FinalsBracketPage />} />

        {/* The one badge scanner, a phone-first, full-screen tool — no dashboard chrome between
            the staff and the camera. Marshals, Secretariat and Admin; the Secretariat desk is one of
            its posts, offered to Secretariat and Admin only. */}
        <Route element={<MarshalRoute />}>
          <Route path="/scan" element={<ScanPage />} />
          {/* Booking tours by badge (ATOP, 2026-10-20). Deliberately unlinked: briefed marshals only. */}
          <Route path="/scan/tours" element={<TourScanPage />} />
        </Route>
        {/* The desk had its own page before it became a post on the scanner. Old links still land. */}
        <Route path="/desk" element={<Navigate to="/scan" replace />} />

        {/* The submission flow lives outside the dashboard in a focused shell —
            composing an entry is an application, not a dashboard page. It's
            applicant-only: pure reviewers are bounced to their review queue. */}
        <Route element={<ApplicantRoute />}>
          <Route element={<SubmissionLayout />}>
            <Route path="/entries/new" element={<NewEntryPage />} />
            <Route path="/entries/:id" element={<EntryEditorPage />} />
          </Route>
        </Route>

        {/* Convention booking, outside the dashboard chrome. Signed in still — a booking
            belongs to an account so the payer can come back to it — just not buried. */}
        <Route element={<ConventionLayout />}>
          <Route path="/convention/register" element={<NewRegistrationPage />} />
          {/* Same wizard, resuming a saved draft. */}
          <Route path="/convention/register/:id" element={<NewRegistrationPage />} />
          <Route path="/convention/registrations/:id" element={<RegistrationDetailPage />} />
          {/* The tour picker earns a route rather than a dialog: the six posters carry the
              itineraries and inclusions, and they have to be big enough to read. */}
          <Route path="/convention/registrations/:id/tours/:delegateId" element={<TourPickerPage />} />
        </Route>

        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<OverviewPage />} />
          <Route element={<ApplicantRoute />}>
            <Route path="entries" element={<EntriesListPage />} />
          </Route>
          <Route path="summary" element={<SummaryPage />} />
          <Route path="review" element={<ReviewQueuePage />} />
          <Route path="review/:id" element={<ReviewEntryPage />} />
          <Route path="scoring" element={<ScoringQueuePage />} />
          <Route path="finals" element={<FinalsQueuePage />} />

          {/* The convention landing stays in the dashboard — it's where a member finds the
              thing. Booking and paying happen in their own shell (below): registering a
              delegation is a task, not a dashboard page, and half the people doing it are
              not members browsing a dashboard at all. */}
          <Route path="convention" element={<ConventionPage />} />
          {/* The representative's own allocation page. Role-gated at the route; whether they
              have actually been given a region is a question for the page, which explains it. */}
          <Route element={<RegionalRepRoute />}>
            <Route path="regional" element={<RegionalDelegatesPage />} />
          </Route>
          <Route element={<RegistrationsAdminRoute />}>
            <Route path="admin/registrations" element={<AdminRegistrationsPage />} />
            <Route path="admin/tallies" element={<AdminTalliesPage />} />
            <Route path="admin/registrations/:id" element={<AdminRegistrationDetailPage />} />
            {/* The booker's picker, as the secretariat: past the deadline, on any booking. */}
            <Route path="admin/registrations/:id/tours/:delegateId" element={<TourPickerPage staff />} />
          </Route>
          <Route element={<CheckInAdminRoute />}>
            {/* Checkpoints, the desk list and (for admins) staff: one page, one tab each. */}
            <Route path="admin/checkin" element={<CheckInPage />} />
            <Route path="admin/checkin/checkpoints/:id" element={<CheckpointDetailPage />} />
            {/* Where they lived before the merge. */}
            <Route path="admin/checkpoints" element={<OldCheckpoints />} />
            <Route path="admin/checkpoints/new" element={<Navigate to="/dashboard/admin/checkin/checkpoints/new" replace />} />
            <Route path="admin/checkpoints/:id" element={<OldCheckpoint />} />
            <Route path="admin/checkin/desk" element={<Navigate to="/dashboard/admin/checkin?tab=desk" replace />} />
          </Route>
          <Route element={<AdminRoute />}>
            {/* Adding a checkpoint is an admin's, like opening one (ATOP, 2026-10-15). */}
            <Route path="admin/checkin/checkpoints/new" element={<NewCheckpointPage />} />
            <Route path="admin/reviewers" element={<ReviewerAdminPage />} />
            {/* The six Pearl Awards admin screens are tabs of one page; old URLs land on their tab. */}
            <Route path="admin/pearl" element={<PearlAdminPage />} />
            <Route path="admin/assessors" element={<Navigate to="/dashboard/admin/pearl?tab=assessors" replace />} />
            <Route path="admin/scoring" element={<Navigate to="/dashboard/admin/pearl?tab=scoring" replace />} />
            <Route path="admin/adjudicators" element={<Navigate to="/dashboard/admin/pearl?tab=adjudicators" replace />} />
            <Route path="admin/finals" element={<Navigate to="/dashboard/admin/pearl?tab=finals" replace />} />
            <Route path="admin/finalists" element={<Navigate to="/dashboard/admin/pearl?tab=finalists" replace />} />
            <Route path="admin/announce" element={<Navigate to="/dashboard/admin/pearl?tab=announce" replace />} />
            <Route path="admin/access" element={<AdminAccessPage />} />
            {/* The staff lists have moved three times; an old bookmark still lands on them. */}
            <Route path="admin/checkin/staff" element={<OldStaff />} />
            <Route path="admin/checkpoints/marshals" element={<Navigate to="/dashboard/admin/checkin?tab=staff" replace />} />
            <Route path="admin/regional" element={<RegionalAllocationsPage />} />
            <Route path="admin/registration-admins" element={<RegistrationAdminsPage />} />
            <Route path="admin/evaluations" element={<AdminEvaluationPage />} />
          </Route>
          <Route path="repository" element={<Navigate to="/library" replace />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="/*" element={<App />} />
    </Routes>
  )
}
