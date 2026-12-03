// Role-driven dashboard navigation. Applicants compose and submit entries;
// reviewers (Secretariat / Validator / Admin) work the review queue. A user with
// both kinds of role sees both sets.

export const ROLE_LABELS = {
  Applicant: 'Applicant',
  Secretariat: 'Secretariat',
  Validator: 'Validator',
  Twg: 'Technical Working Group',
  '3PIC': 'Third-Party Independent Committee',
  Adjudicator: 'Adjudicator',
  RegionalRepresentative: 'Regional Representative',
  Marshal: 'Marshal',
  RegistrationAdmin: 'Registration Admin',
  Admin: 'Administrator',
}

// Roles that may review submitted entries (mirrors the backend's reviewer roles).
export const REVIEWER_ROLES = ['Admin', 'Secretariat', 'Validator']
export const isReviewer = (roles = []) => roles.some((r) => REVIEWER_ROLES.includes(r))

// Roles that score entries in the pre-finals stage (mirrors the backend's /scoring roles).
// 3PIC are the assessors; Admins can view/oversee and override.
export const ASSESSOR_ROLES = ['Admin', '3PIC']
export const isAssessor = (roles = []) => roles.some((r) => ASSESSOR_ROLES.includes(r))
// A 3PIC assessor with no applicant/reviewer role belongs in the scoring workspace.
export const isPureAssessor = (roles = []) =>
  roles.includes('3PIC') && !roles.includes('Applicant') && !isReviewer(roles)

// Roles that rank finalists in the finals stage (mirrors the backend's /finals roles).
// Adjudicators are the finals panel — deliberately separate from the 3PIC assessors who score
// pre-finals; Admins can view/oversee and override.
export const ADJUDICATOR_ROLES = ['Admin', 'Adjudicator']
export const isAdjudicator = (roles = []) => roles.some((r) => ADJUDICATOR_ROLES.includes(r))
// An adjudicator with no other working role belongs in the finals workspace.
export const isPureAdjudicator = (roles = []) =>
  roles.includes('Adjudicator') &&
  !roles.includes('Applicant') &&
  !roles.includes('3PIC') &&
  !isReviewer(roles)

// A reviewer with no applicant role belongs in the review workspace — they have
// no entries of their own, so the applicant pages (overview, my entries, the
// submission editor) are empty or unusable for them.
export const isPureReviewer = (roles = []) => isReviewer(roles) && !roles.includes('Applicant')

export const isAdmin = (roles = []) => roles.includes('Admin')

// Registers their region's delegates against ATOP's per-region seat allocation (M7). Holding the
// role is only half of it — the backend also needs an appointment saying which region, so the
// allocation page handles "role but no region yet" rather than assuming one.
export const isRegionalRep = (roles = []) => roles.includes('RegionalRepresentative')
// A representative with no other working role belongs on their own page: they have no entries to
// compose and no queue to work.
export const isPureRegionalRep = (roles = []) =>
  isRegionalRep(roles) && !isReviewer(roles) && !isAssessor(roles) && !isAdjudicator(roles)

// Who may work the convention registration list. Mirrors the backend's RegistrationStaff policy —
// Secretariat, Registration Admin or Admin. Deliberately narrower than REVIEWER_ROLES: a Validator
// reviews entries, not bookings.
export const REGISTRATION_ADMIN_ROLES = ['Admin', 'Secretariat', 'RegistrationAdmin']
export const canManageRegistrations = (roles = []) =>
  roles.some((r) => REGISTRATION_ADMIN_ROLES.includes(r))

// Who may scan badges at a checkpoint (mirrors the backend's /marshal policy). Marshals are the
// guards; Secretariat and Admin can stand in at a meal or a bus without being granted a second role.
export const CHECKIN_ROLES = ['Admin', 'Secretariat', 'Marshal']
export const canScan = (roles = []) => roles.some((r) => CHECKIN_ROLES.includes(r))
// Who works the main gate (mirrors the backend's /gate policy). The gate is the marshals' post and
// the desk the secretariat's (ATOP, 2026-10-15), so each phone shows one job; staff who work both
// are given both roles.
export const GATE_ROLES = ['Admin', 'Marshal']
export const canWorkGate = (roles = []) => roles.some((r) => GATE_ROLES.includes(r))
// Who runs check-in rather than standing at a door: the checkpoint lists and their corrections, the
// desk list and the Secretariat desk (mirrors the backend's /admin/checkpoints and /desk policies).
// Narrower than canManageRegistrations — a Registration Admin works the bookings, not the venue.
// Creating, opening, closing and deleting checkpoints is Admin only (isAdmin): opening a session
// closes the one running, so one person owns it.
export const CHECKIN_ADMIN_ROLES = ['Admin', 'Secretariat']
export const canManageCheckIn = (roles = []) => roles.some((r) => CHECKIN_ADMIN_ROLES.includes(r))
export const isMarshal = (roles = []) => roles.includes('Marshal')
// A marshal with no back-office role belongs on the scanner. Applicant is deliberately ignored:
// every self-registered account carries it, so a guard's account is [Applicant, Marshal] and would
// otherwise never count as "only" a marshal.
export const isPureMarshal = (roles = []) =>
  isMarshal(roles) &&
  !isReviewer(roles) &&
  !isAssessor(roles) &&
  !isAdjudicator(roles) &&
  !isRegionalRep(roles) &&
  !canManageRegistrations(roles)

// The registration desk and nothing else (ATOP, 2026-10-05): a Registration Admin with no other
// working role sees Registrations and Tallies, plus their profile. Every account also holds
// Applicant, so that one doesn't count against them — the desk is staff, not an entrant. Marshal
// does: a Registration Admin who also guards a door needs the scanner, which lives outside these paths.
const WORKING_ROLES = ['Admin', 'Secretariat', 'Validator', 'TWG', '3PIC', 'Adjudicator', 'RegionalRepresentative', 'Marshal']
export const isRegistrationDeskOnly = (roles = []) =>
  roles.includes('RegistrationAdmin') && !roles.some((r) => WORKING_ROLES.includes(r))

// The pages a desk-only account may open; anything else sends them back to the registration list.
const DESK_PATHS = ['/dashboard/admin/registrations', '/dashboard/admin/tallies', '/dashboard/profile']
const isDeskPath = (path = '') => DESK_PATHS.some((p) => path === p || path.startsWith(`${p}/`))

// Highest-privilege role wins for the badge shown in the shell.
const ROLE_PRECEDENCE = ['Admin', 'Secretariat', 'Validator', 'Twg', '3PIC', 'Adjudicator', 'RegionalRepresentative', 'RegistrationAdmin', 'Marshal', 'Applicant']

export function primaryRole(roles = []) {
  for (const role of ROLE_PRECEDENCE) if (roles.includes(role)) return role
  return roles[0] || 'Applicant'
}

export function roleLabel(role) {
  return ROLE_LABELS[role] || role
}

// Compact labels for the tight role chip (sidebar + topbar), where the full names are too long.
// The full name is kept for the chip's hover tooltip and everywhere else via roleLabel().
const ROLE_SHORT = { Twg: 'TWG', '3PIC': '3PIC', RegionalRepresentative: 'Regional Rep', RegistrationAdmin: 'Reg. Admin' }
export function roleChipLabel(role) {
  return ROLE_SHORT[role] || roleLabel(role)
}

const OVERVIEW = { to: '/dashboard', end: true, label: 'Overview', icon: 'fa-gauge-high' }
const MY_ENTRIES = { to: '/dashboard/entries', label: 'My Entries', icon: 'fa-folder-open' }
const SUMMARY = { to: '/dashboard/summary', label: 'Summary', icon: 'fa-chart-pie' }
const REVIEW = { to: '/dashboard/review', label: 'Review Queue', icon: 'fa-clipboard-check' }
// Admins get the same list reframed as oversight — every entry, incl. drafts.
const SUBMISSIONS = { to: '/dashboard/review', label: 'Submissions', icon: 'fa-layer-group' }
// 3PIC scoring workspace, and the admin management of it.
const SCORING = { to: '/dashboard/scoring', label: 'Scoring', icon: 'fa-star-half-stroke' }
const ASSESSORS = { to: '/dashboard/admin/assessors', label: 'Assessors', icon: 'fa-user-check' }
const RESULTS = { to: '/dashboard/admin/scoring', label: 'Scoring Results', icon: 'fa-ranking-star' }
// Finals adjudication workspace, and the admin management of it.
const FINALS = { to: '/dashboard/finals', label: 'Finals', icon: 'fa-gavel' }
const ADJUDICATORS = { to: '/dashboard/admin/adjudicators', label: 'Adjudicators', icon: 'fa-user-tie' }
const WINNERS = { to: '/dashboard/admin/finals', label: 'Finals Results', icon: 'fa-trophy' }
// The whole finalist roster on one screen, shaped like the official list so the two can be read
// against each other — the per-category boards answer a different question.
const ROSTER = { to: '/dashboard/admin/finalists', label: 'All Finalists', icon: 'fa-list-ol' }
// The one switch that releases the judging outcome to entrants, the repository and the score mail.
const ANNOUNCE = { to: '/dashboard/admin/announce', label: 'Announce Results', icon: 'fa-bullhorn' }
const ACCESS = { to: '/dashboard/admin/access', label: 'Manage Validators', icon: 'fa-user-shield' }
// Convention registration (M6): the delegate's own booking, and the secretariat's list of them.
const CONVENTION = { to: '/dashboard/convention', label: 'National Convention 2026', icon: 'fa-calendar-days' }
const REGISTRATIONS = { to: '/dashboard/admin/registrations', label: 'Registrations', icon: 'fa-ticket' }
// The counts that get handed to a supplier — shirt sizes and tour fill. Sits with Registrations
// because it is the same secretariat job, read off the same bookings.
const TALLIES = { to: '/dashboard/admin/tallies', label: 'Tallies', icon: 'fa-chart-simple' }
// The post-convention form's answers. Admin only: the comments name people and offices.
const EVALUATIONS = { to: '/dashboard/admin/evaluations', label: 'Evaluations', icon: 'fa-clipboard-check' }
// The representative's own page, and the admin's grant/appoint table behind it.
const MY_REGION = { to: '/dashboard/regional', label: 'My Region', icon: 'fa-map-location-dot' }
const ALLOCATIONS = { to: '/dashboard/admin/regional', label: 'Regional Allocations', icon: 'fa-users-between-lines' }
// Convention check-in, its own sidebar section, two links. One scanner for everyone (full-screen,
// outside the dashboard — the desk and the kit table are posts on it), and the secretariat's one page
// of who's been where: attendance, registration, checkpoints and, for admins, staff, each a tab.
const SCAN = { to: '/scan', label: 'Scanner', icon: 'fa-qrcode' }
const CHECKIN = { to: '/dashboard/admin/checkin', label: 'Check-in & attendance', icon: 'fa-clipboard-list' }
// Who holds the Registration Admin role — granted and revoked here.
const DESK_STAFF = { to: '/dashboard/admin/registration-admins', label: 'Registration Admins', icon: 'fa-id-card-clip' }
// Award categories now live on the public marketing page (ungated). The dashboard
// nav links out to it rather than hosting its own copy.
const AWARDS = { to: '/awards', label: 'Award Categories', icon: 'fa-award' }
// Judged entries and winners, open to every signed-in user once results are announced.
const REPOSITORY = { to: '/dashboard/repository', label: 'Entries & Winners', icon: 'fa-book-open' }
const PROFILE = { to: '/dashboard/profile', label: 'Profile', icon: 'fa-id-badge' }

// Sidebar nav grouped into role-based sections: [{ label, items }]. A user with several roles gets
// several sections; the trailing section (label null) is the always-present general links. The shell
// only renders section headers when there's more than one role section, so single-role users stay flat.
export function navForRoles(roles = []) {
  if (isRegistrationDeskOnly(roles)) {
    return [
      { label: 'Registration', items: [REGISTRATIONS, TALLIES] },
      { label: null, items: [PROFILE] },
    ]
  }

  const reviewer = isReviewer(roles)
  const assessor = isAssessor(roles)
  const adjudicator = isAdjudicator(roles)
  const admin = isAdmin(roles)
  const regionalRep = isRegionalRep(roles)
  const marshal = isMarshal(roles)
  // Default to the applicant view only for users with no back-office role.
  const applicant = roles.includes('Applicant') || (!reviewer && !assessor && !adjudicator && !regionalRep && !marshal)

  const groups = []
  // Marshals get the scanner; the secretariat and admins get the Check-in page, whose Open scanner
  // button goes to the same place, so a second link to it would only be clutter.
  const checkIn = canScan(roles) && {
    label: 'Check-in',
    items: canManageCheckIn(roles) ? [CHECKIN] : [SCAN],
  }
  // A guard's one job, first thing in their sidebar.
  if (checkIn && isPureMarshal(roles)) groups.push(checkIn)
  if (applicant) groups.push({ label: 'Applicant', items: [OVERVIEW, MY_ENTRIES] })
  // Anyone with an account may register for the convention — attending isn't tied to a role,
  // so this sits in its own section rather than under any one of them.
  groups.push({ label: 'Convention', items: [CONVENTION] })
  if (reviewer) groups.push({ label: 'Review', items: [SUMMARY, admin ? SUBMISSIONS : REVIEW] })
  // The assessor's own queue. Admins score too — the endpoints accept Admin and the page gates on
  // isAssessor — but the link was 3PIC-only, so an admin's only way in was typing the URL.
  if (assessor) groups.push({ label: 'Scoring', items: [SCORING] })
  if (roles.includes('Adjudicator')) groups.push({ label: 'Finals', items: [FINALS] }) // the adjudicator's own queue
  if (regionalRep) groups.push({ label: 'Regional', items: [MY_REGION] })
  if (checkIn && !isPureMarshal(roles)) groups.push(checkIn)

  if (admin) {
    // One admin list of 11 links mixed three jobs; grouped by area, as VISITA's sidebar is.
    groups.push({ label: 'Pearl Awards admin', items: [ASSESSORS, RESULTS, ADJUDICATORS, ROSTER, WINNERS, ANNOUNCE] })
    groups.push({ label: 'Convention admin', items: [REGISTRATIONS, TALLIES, EVALUATIONS, ALLOCATIONS, DESK_STAFF] })
    groups.push({ label: 'Access', items: [ACCESS] })
  } else if (canManageRegistrations(roles)) {
    // A Secretariat without the Admin role still works the registration list — and the tallies
    // taken off it, which is the secretariat's job rather than the admin's.
    groups.push({ label: 'Administration', items: [REGISTRATIONS, TALLIES] })
  }
  groups.push({ label: null, items: [REPOSITORY, AWARDS, PROFILE] })
  return groups
}

// Applicant-only routes: the entry list and the focused submission editor. A
// pure reviewer should never be parked on one of these.
export function isApplicantOnlyPath(path = '') {
  return path === '/dashboard/entries' || path.startsWith('/entries')
}

// Where a freshly signed-in user belongs. Pure reviewers land in the review
// queue; everyone else gets the applicant overview.
export function roleHome(roles = []) {
  if (isRegistrationDeskOnly(roles)) return '/dashboard/admin/registrations'
  if (isPureReviewer(roles)) return '/dashboard/review'
  if (isPureAssessor(roles)) return '/dashboard/scoring'
  if (isPureAdjudicator(roles)) return '/dashboard/finals'
  if (isPureRegionalRep(roles)) return '/dashboard/regional'
  if (isPureMarshal(roles)) return '/scan'
  return '/dashboard'
}

// Whether a role set may view a path. Used to vet a remembered post-login `from`
// target so a stale deep link can't drop a reviewer on an applicant-only page.
export function canAccessPath(path, roles = []) {
  if (isRegistrationDeskOnly(roles)) return isDeskPath(path)
  return !(isPureReviewer(roles) && isApplicantOnlyPath(path))
}
