import { api } from './apiClient'

// The public e-library (ATOP, 2026-12-09): every judged entry of the edition with its summary, place
// and narratives. Anyone with the link can read it, so no `auth` here. The API sends no score.
export const LIBRARY_PATH = '/library'
export const getLibrary = () => api.get('/award-repository/')
export const getLibraryEntry = (id) => api.get(`/award-repository/${encodeURIComponent(id)}`)

// The address the QR codes carry: this site's own origin, so staging prints a staging link and prod a prod one.
export const libraryUrl = () => `${window.location.origin}${LIBRARY_PATH}`
