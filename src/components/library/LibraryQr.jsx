import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { libraryUrl } from '@/lib/library'

/**
 * The e-library's QR (ATOP, 2026-12-09), for the results slides and the certificates. Drawn in the
 * browser from this site's own origin, so staging draws a staging link and prod a prod one. Drawn large
 * on whole pixels per module (16px) so a PNG blown up on a slide keeps crisp edges, with the 4-module
 * quiet zone the QR standard asks for; the SVG is for the certificate PDFs (it prints at any size).
 */
const OPTS = { margin: 4, errorCorrectionLevel: 'Q', color: { dark: '#17284a', light: '#ffffff' } }

// shortcut: a host check by name; staging and local builds draw their own origin, never the real site's.
const wrongHost = () => /^(localhost|127\.|\[::1\])/.test(window.location.hostname) || /staging|dev\./.test(window.location.hostname)

export default function LibraryQr() {
  const canvas = useRef(null)
  const [failed, setFailed] = useState(false)
  const url = libraryUrl()

  useEffect(() => {
    if (!canvas.current) return
    let cancelled = false
    QRCode.toCanvas(canvas.current, url, {
      ...OPTS,
      scale: 16,
    }).then(() => {
      // qrcode pins an inline px width and height; hand sizing back to the stylesheet so it stays square.
      if (cancelled || !canvas.current) return
      canvas.current.style.width = ''
      canvas.current.style.height = ''
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [url])

  const save = (href, name) => {
    const a = document.createElement('a')
    a.href = href
    a.download = name
    a.click()
  }
  const downloadPng = () => save(canvas.current.toDataURL('image/png'), 'atop-pearl-e-library-qr.png')
  const downloadSvg = async () => {
    const svg = await QRCode.toString(url, { ...OPTS, type: 'svg' })
    const href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    save(href, 'atop-pearl-e-library-qr.svg')
    URL.revokeObjectURL(href)
  }

  return (
    <div className="lq">
      {failed ? <p className="lq-fail">The QR could not be drawn. The link still works: {url}</p> : (
        <canvas ref={canvas} aria-label={`QR code for ${url}`} />
      )}
      <div className="lq-side">
        {wrongHost() && (
          <p className="lq-warn" role="alert">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" /> This code points to {window.location.origin}, not the real site.
            Download it from the live Announce page before it goes on a slide or certificate.
          </p>
        )}
        <p className="lq-url">{url}</p>
        <div className="lq-actions">
          <button type="button" className="dash-btn" onClick={downloadPng} disabled={failed}>
            <i className="fas fa-download" aria-hidden="true" /> Download PNG
          </button>
          <button type="button" className="dash-btn" onClick={downloadSvg} disabled={failed}>
            <i className="fas fa-download" aria-hidden="true" /> Download SVG
          </button>
        </div>
        <p className="lq-hint">PNG for slides, SVG for the certificate PDFs. Print it with a line such as &ldquo;Scan to see the 2026 entries and winners&rdquo; beside it.</p>
      </div>
      <style>{`
        .lq { color-scheme: only light; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
        .lq canvas { width: 100%; max-width: 220px; height: auto; aspect-ratio: 1 / 1; border: 1px solid var(--gray-200); border-radius: var(--radius-sm); }
        .lq-side { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
        .lq-url { font-size: 0.85rem; color: var(--gray-600); overflow-wrap: anywhere; }
        .lq .dash-btn { min-height: 44px; }
        .lq-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .lq-hint { font-size: 0.82rem; color: var(--gray-600); margin: 0; }
        .lq-warn { font-size: 0.85rem; color: #991b1b; background: #fef2f2; border: 1px solid #fecaca; border-radius: var(--radius-sm); padding: 8px 10px; margin: 0; overflow-wrap: anywhere; }
        .lq-fail { font-size: 0.9rem; color: var(--gray-600); overflow-wrap: anywhere; }
        @media (min-width: 640px) { .lq { flex-direction: row; align-items: center; gap: 20px; } }
      `}</style>
    </div>
  )
}
