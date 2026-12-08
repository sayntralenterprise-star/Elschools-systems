import { useEffect, useState } from 'react'
import { Download, IdCard, Printer } from 'lucide-react'
import { SchoolBrandMark, StudentAvatar } from '@/components/Avatars'
import { Button } from '@/components/ui/button'
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import { cn } from '@/lib/utils'

export interface IdCardPersonData {
  kind: 'student' | 'teaching' | 'non_teaching'
  fullName: string
  idNumber: string
  primarySubtitle: string
  secondarySubtitle: string
  status: string
  photoUrl?: string
  phone?: string
  bloodGroup?: string
  validSession?: string
}

interface InstitutionalIdCardDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  person: IdCardPersonData | null
  onNotice?: (message: string) => void
}

const CARD_ACCENTS = [
  { label: 'School Theme', value: '' },
  { label: 'Royal Blue', value: '#1E3A8A' },
  { label: 'Emerald', value: '#065F46' },
  { label: 'Crimson', value: '#991B1B' },
  { label: 'Slate Dark', value: '#0F172A' },
]

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src.trim()) {
      resolve(null)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export function InstitutionalIdCardDrawer({
  open,
  onOpenChange,
  person,
  onNotice,
}: InstitutionalIdCardDrawerProps) {
  const { school } = useSchoolConfig()
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape')
  const [photoShape, setPhotoShape] = useState<'rounded' | 'circle' | 'square'>('rounded')
  const [customAccent, setCustomAccent] = useState('')
  const [showMotto, setShowMotto] = useState(true)
  const [showContact, setShowContact] = useState(true)
  const [showBloodGroup, setShowBloodGroup] = useState(true)

  // Editable card fields so each school can tailor ID cards freely
  const [cardSchoolTitle, setCardSchoolTitle] = useState(school.schoolName)
  const [cardBadgeLabel, setCardBadgeLabel] = useState('')
  const [cardFullName, setCardFullName] = useState('')
  const [cardIdNumber, setCardIdNumber] = useState('')
  const [cardPrimarySub, setCardPrimarySub] = useState('')
  const [cardSecondarySub, setCardSecondarySub] = useState('')
  const [cardPhone, setCardPhone] = useState('')
  const [cardBloodGroup, setCardBloodGroup] = useState('')
  const [cardValidSession, setCardValidSession] = useState(school.currentSession)
  const [customFieldLabel, setCustomFieldLabel] = useState('')
  const [customFieldValue, setCustomFieldValue] = useState('')
  const [footerNote, setFooterNote] = useState(
    `Property of ${school.schoolName}. If found, please return to the Administration Office.`
  )
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (!person) return
    setCardSchoolTitle(school.schoolName)
    setCardBadgeLabel(
      person.kind === 'student'
        ? 'STUDENT ID'
        : person.kind === 'teaching'
          ? 'TEACHING STAFF'
          : 'NON-TEACHING STAFF'
    )
    setCardFullName(person.fullName)
    setCardIdNumber(person.idNumber)
    setCardPrimarySub(person.primarySubtitle)
    setCardSecondarySub(person.secondarySubtitle)
    setCardPhone(person.phone ?? '')
    setCardBloodGroup(person.bloodGroup ?? '')
    setCardValidSession(person.validSession ?? school.currentSession)
    setFooterNote(
      `Property of ${school.schoolName}. If found, please return to the Administration Office.`
    )
  }, [person, school.currentSession, school.schoolName])

  if (!person) return null

  const accent = customAccent || school.accentColor || '#1E3A8A'

  const handleExportPng = async () => {
    setExporting(true)
    try {
      const isLandscape = orientation === 'landscape'
      const width = isLandscape ? 860 : 560
      const height = isLandscape ? 540 : 860
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, width, height)

      const headerH = isLandscape ? 128 : 150
      ctx.fillStyle = accent
      ctx.fillRect(0, 0, width, headerH)

      const badgeImg = await loadImg(school.logoUrl)
      if (badgeImg) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(58, headerH / 2, 34, 0, Math.PI * 2)
        ctx.clip()
        ctx.drawImage(badgeImg, 24, headerH / 2 - 34, 68, 68)
        ctx.restore()
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.2)'
        ctx.beginPath()
        ctx.arc(58, headerH / 2, 32, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#FFFFFF'
        ctx.font = 'bold 20px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(school.shortCode.slice(0, 3).toUpperCase(), 58, headerH / 2 + 7)
      }

      ctx.textAlign = 'left'
      ctx.fillStyle = '#FFFFFF'
      ctx.font = 'bold 24px sans-serif'
      ctx.fillText(cardSchoolTitle, 108, 54)
      if (showMotto && school.motto) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)'
        ctx.font = '14px sans-serif'
        ctx.fillText(school.motto, 108, 80)
      }

      ctx.fillStyle = 'rgba(255,255,255,0.22)'
      const badgeW = 190
      ctx.fillRect(width - badgeW - 24, 34, badgeW, 34)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = 'bold 13px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(cardBadgeLabel, width - badgeW / 2 - 24, 56)

      const photoX = isLandscape ? 36 : width / 2 - 80
      const photoY = isLandscape ? headerH + 34 : headerH + 30
      const photoSize = 160
      ctx.fillStyle = '#F1F5F9'
      ctx.fillRect(photoX, photoY, photoSize, photoSize)
      ctx.strokeStyle = accent
      ctx.lineWidth = 3
      ctx.strokeRect(photoX, photoY, photoSize, photoSize)

      const photoImg = await loadImg(person.photoUrl ?? '')
      if (photoImg) {
        ctx.drawImage(photoImg, photoX, photoY, photoSize, photoSize)
      } else {
        ctx.fillStyle = accent
        ctx.font = 'bold 46px sans-serif'
        ctx.textAlign = 'center'
        const initials = cardFullName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? '')
          .join('')
        ctx.fillText(initials || 'ID', photoX + photoSize / 2, photoY + photoSize / 2 + 16)
      }

      const textX = isLandscape ? photoX + photoSize + 34 : 44
      let textY = isLandscape ? headerH + 60 : photoY + photoSize + 48
      ctx.textAlign = 'left'

      ctx.fillStyle = '#0F172A'
      ctx.font = 'bold 28px sans-serif'
      ctx.fillText(cardFullName, textX, textY)
      textY += 34

      ctx.fillStyle = accent
      ctx.font = 'bold 20px monospace'
      ctx.fillText(`ID: ${cardIdNumber}`, textX, textY)
      textY += 34

      ctx.fillStyle = '#334155'
      ctx.font = '18px sans-serif'
      ctx.fillText(cardPrimarySub, textX, textY)
      textY += 28
      ctx.fillStyle = '#64748B'
      ctx.font = '16px sans-serif'
      ctx.fillText(cardSecondarySub, textX, textY)
      textY += 28

      if (showContact && cardPhone) {
        ctx.fillText(`Contact: ${cardPhone}`, textX, textY)
        textY += 26
      }
      if (showBloodGroup && cardBloodGroup) {
        ctx.fillText(`Blood Group: ${cardBloodGroup}`, textX, textY)
        textY += 26
      }
      if (customFieldLabel.trim() && customFieldValue.trim()) {
        ctx.fillText(`${customFieldLabel.trim()}: ${customFieldValue.trim()}`, textX, textY)
        textY += 26
      }
      ctx.fillText(`Valid: ${cardValidSession}`, textX, textY)

      const footerH = 64
      ctx.fillStyle = '#F8FAFC'
      ctx.fillRect(0, height - footerH, width, footerH)
      ctx.strokeStyle = '#E2E8F0'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, height - footerH)
      ctx.lineTo(width, height - footerH)
      ctx.stroke()

      ctx.fillStyle = '#475569'
      ctx.font = '13px sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(footerNote.slice(0, 88), 28, height - 26)

      const url = canvas.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = url
      a.download = `${cardIdNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}-id-card.png`
      a.click()
      onNotice?.(`Exported ID card image (${a.download}).`)
    } finally {
      setExporting(false)
    }
  }

  const handleExportPdfPrint = () => {
    const win = window.open('', '_blank', 'width=820,height=640')
    if (!win) {
      window.print()
      return
    }
    const initials = cardFullName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
    const radiusPx = photoShape === 'circle' ? '9999px' : photoShape === 'square' ? '2px' : '10px'
    const photoHtml = person.photoUrl
      ? `<img src="${person.photoUrl}" style="width:110px;height:110px;object-fit:cover;border-radius:${radiusPx};border:2px solid ${accent};" />`
      : `<div style="width:110px;height:110px;border-radius:${radiusPx};border:2px solid ${accent};background:#f1f5f9;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:${accent};">${initials}</div>`
    const badgeHtml = school.logoUrl
      ? `<img src="${school.logoUrl}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;background:#fff;" />`
      : `<div style="width:44px;height:44px;border-radius:8px;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;">${school.shortCode}</div>`

    win.document.write(`<!doctype html><html><head><title>${cardFullName} — ID Card</title>
      <style>
        body{font-family:system-ui,-apple-system,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;background:#f8fafc;}
        .card{width:${orientation === 'landscape' ? '480px' : '320px'};background:#fff;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;box-shadow:0 10px 25px rgba(0,0,0,.08);}
        .hdr{background:${accent};color:#fff;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;}
        .body{padding:20px;display:flex;flex-direction:${orientation === 'landscape' ? 'row' : 'column'};align-items:${orientation === 'landscape' ? 'flex-start' : 'center'};gap:18px;text-align:${orientation === 'landscape' ? 'left' : 'center'};}
        .ftr{background:#f8fafc;border-top:1px solid #e2e8f0;padding:10px 18px;font-size:11px;color:#475569;}
        @media print { body{background:#fff;} .card{box-shadow:none;} }
      </style></head><body>
      <div class="card">
        <div class="hdr">
          <div style="display:flex;align-items:center;gap:12px;">${badgeHtml}<div><div style="font-weight:700;font-size:15px;">${cardSchoolTitle}</div>${showMotto ? `<div style="font-size:11px;opacity:.85;">${school.motto}</div>` : ''}</div></div>
          <span style="font-size:10px;font-weight:700;background:rgba(255,255,255,.2);padding:4px 8px;border-radius:6px;">${cardBadgeLabel}</span>
        </div>
        <div class="body">
          ${photoHtml}
          <div>
            <div style="font-size:18px;font-weight:700;color:#0f172a;">${cardFullName}</div>
            <div style="font-family:monospace;font-size:13px;font-weight:700;color:${accent};margin:4px 0 8px;">ID: ${cardIdNumber}</div>
            <div style="font-size:13px;color:#334155;font-weight:600;">${cardPrimarySub}</div>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">${cardSecondarySub}</div>
            ${showContact && cardPhone ? `<div style="font-size:11px;color:#64748b;margin-top:6px;">Tel: ${cardPhone}</div>` : ''}
            ${showBloodGroup && cardBloodGroup ? `<div style="font-size:11px;color:#64748b;">Blood Group: ${cardBloodGroup}</div>` : ''}
            ${customFieldLabel.trim() && customFieldValue.trim() ? `<div style="font-size:11px;color:#64748b;">${customFieldLabel.trim()}: ${customFieldValue.trim()}</div>` : ''}
            <div style="font-size:11px;color:#64748b;margin-top:4px;">Valid: ${cardValidSession}</div>
          </div>
        </div>
        <div class="ftr">${footerNote}</div>
      </div>
      <script>setTimeout(() => window.print(), 250);</script>
      </body></html>`)
    win.document.close()
    onNotice?.(`Opened print / PDF dialog for ${cardFullName}'s ID card.`)
  }

  return (
    <SlideOver open={open} onOpenChange={onOpenChange}>
      <SlideOverContent size="lg">
        <SlideOverHeader>
          <SlideOverTitle className="flex items-center gap-2">
            <IdCard className="h-5 w-5 text-[var(--color-accent)]" />
            Institutional ID Card Designer &amp; Export
          </SlideOverTitle>
          <SlideOverDescription>
            Edit any field, customize layout &amp; colors, and export as PNG image or PDF.
          </SlideOverDescription>
        </SlideOverHeader>

        <div className="space-y-4">
          {/* Live Card Preview */}
          <div className="flex justify-center rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4">
            <div
              className={cn(
                'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg transition-all',
                orientation === 'landscape' ? 'w-full max-w-[440px]' : 'w-full max-w-[300px]'
              )}
            >
              <div
                className="flex items-center justify-between gap-3 px-4 py-3 text-white"
                style={{ backgroundColor: accent }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <SchoolBrandMark
                    shortCode={school.shortCode}
                    logoUrl={school.logoUrl}
                    schoolName={cardSchoolTitle}
                    className="h-9 w-9 bg-white/15"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{cardSchoolTitle}</p>
                    {showMotto && (
                      <p className="truncate text-[10px] text-white/85">{school.motto}</p>
                    )}
                  </div>
                </div>
                <span className="shrink-0 rounded bg-white/20 px-2 py-0.5 text-[9px] font-bold tracking-wider">
                  {cardBadgeLabel}
                </span>
              </div>

              <div
                className={cn(
                  'flex gap-4 p-4',
                  orientation === 'landscape'
                    ? 'flex-row items-center'
                    : 'flex-col items-center text-center'
                )}
              >
                <div
                  className={cn(
                    'shrink-0 overflow-hidden border-2 p-0.5',
                    photoShape === 'circle'
                      ? 'rounded-full'
                      : photoShape === 'square'
                        ? 'rounded-none'
                        : 'rounded-lg'
                  )}
                  style={{ borderColor: accent }}
                >
                  <StudentAvatar
                    className={cn(
                      'h-24 w-24',
                      photoShape === 'circle' && 'rounded-full',
                      photoShape === 'square' && 'rounded-none'
                    )}
                    photoUrl={person.photoUrl}
                    name={cardFullName}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-base font-bold text-slate-900">{cardFullName}</p>
                  <p className="font-mono text-xs font-bold" style={{ color: accent }}>
                    ID: {cardIdNumber}
                  </p>
                  <p className="text-xs font-semibold text-slate-700">{cardPrimarySub}</p>
                  <p className="text-[11px] text-slate-500">{cardSecondarySub}</p>
                  {showContact && cardPhone && (
                    <p className="text-[11px] text-slate-500">Tel: {cardPhone}</p>
                  )}
                  {showBloodGroup && cardBloodGroup && (
                    <p className="text-[11px] text-slate-500">Blood Group: {cardBloodGroup}</p>
                  )}
                  {customFieldLabel.trim() && customFieldValue.trim() && (
                    <p className="text-[11px] text-slate-500">
                      {customFieldLabel.trim()}: {customFieldValue.trim()}
                    </p>
                  )}
                  <p className="text-[10px] font-medium text-slate-400">
                    Valid: {cardValidSession}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-[10px] text-slate-500">
                {footerNote}
              </div>
            </div>
          </div>

          {/* Flexible Field & Design Editor */}
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 text-xs">
            <p className="font-bold text-[var(--color-ink)]">Edit Card Fields &amp; Design</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  School Header Title
                </label>
                <input
                  value={cardSchoolTitle}
                  onChange={(e) => setCardSchoolTitle(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Card Type Badge
                </label>
                <input
                  value={cardBadgeLabel}
                  onChange={(e) => setCardBadgeLabel(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Full Name
                </label>
                <input
                  value={cardFullName}
                  onChange={(e) => setCardFullName(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  ID Number
                </label>
                <input
                  value={cardIdNumber}
                  onChange={(e) => setCardIdNumber(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Class / Role Line
                </label>
                <input
                  value={cardPrimarySub}
                  onChange={(e) => setCardPrimarySub(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Department / Stream Line
                </label>
                <input
                  value={cardSecondarySub}
                  onChange={(e) => setCardSecondarySub(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Contact Phone
                </label>
                <input
                  value={cardPhone}
                  onChange={(e) => setCardPhone(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Valid Term / Session
                </label>
                <input
                  value={cardValidSession}
                  onChange={(e) => setCardValidSession(e.target.value)}
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Custom Field Label (Optional)
                </label>
                <input
                  value={customFieldLabel}
                  onChange={(e) => setCustomFieldLabel(e.target.value)}
                  placeholder="e.g. House / Dorm / NIN"
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Custom Field Value
                </label>
                <input
                  value={customFieldValue}
                  onChange={(e) => setCustomFieldValue(e.target.value)}
                  placeholder="e.g. Victoria House"
                  className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border-subtle)] pt-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Orientation
                </label>
                <div className="flex gap-1.5">
                  {(['landscape', 'portrait'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setOrientation(mode)}
                      className={cn(
                        'flex-1 rounded-[var(--radius-sm)] border px-2 py-1 text-[11px] font-medium capitalize',
                        orientation === mode
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                          : 'border-[var(--color-border)] text-[var(--color-body)]'
                      )}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Photo Frame
                </label>
                <div className="flex gap-1">
                  {(['rounded', 'circle', 'square'] as const).map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      onClick={() => setPhotoShape(shape)}
                      className={cn(
                        'flex-1 rounded-[var(--radius-sm)] border px-1.5 py-1 text-[10px] font-medium capitalize',
                        photoShape === shape
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                          : 'border-[var(--color-border)] text-[var(--color-body)]'
                      )}
                    >
                      {shape}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                  Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {CARD_ACCENTS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      title={c.label}
                      onClick={() => setCustomAccent(c.value)}
                      className={cn(
                        'h-6 w-6 rounded-full border-2 transition-transform',
                        customAccent === c.value ? 'scale-110 border-[var(--color-ink)]' : 'border-white shadow-xs'
                      )}
                      style={{ backgroundColor: c.value || school.accentColor || '#1E3A8A' }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-[11px]">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={showMotto} onChange={(e) => setShowMotto(e.target.checked)} />
                Show Motto
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={showContact} onChange={(e) => setShowContact(e.target.checked)} />
                Show Phone
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={showBloodGroup} onChange={(e) => setShowBloodGroup(e.target.checked)} />
                Show Blood Group
              </label>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--color-muted)]">
                Footer Note
              </label>
              <input
                value={footerNote}
                onChange={(e) => setFooterNote(e.target.value)}
                className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2.5 text-xs"
              />
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleExportPdfPrint}>
              <Printer className="h-3.5 w-3.5" />
              Export / Print PDF
            </Button>
            <Button type="button" variant="primary" size="sm" disabled={exporting} onClick={handleExportPng}>
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Rendering...' : 'Download PNG Image'}
            </Button>
          </div>
        </div>
      </SlideOverContent>
    </SlideOver>
  )
}
