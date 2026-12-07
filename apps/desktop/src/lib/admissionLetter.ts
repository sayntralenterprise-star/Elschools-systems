export type SimpleAdmissionStage = 'Pending' | 'Admitted' | 'Rejected' | 'Registered'

export interface AdmissionLetterData {
  letterRef: string
  decisionDate: string
  schoolName: string
  schoolMotto: string
  currentSession: string
  applicantName: string
  applicationId: string
  classOrProgramme: string
  guardianName: string
  guardianPhone?: string
  learnerTermSingular?: string
  studentNumber?: string
  decisionNote?: string
}

export function normalizeAdmissionStage(status: string): SimpleAdmissionStage {
  const s = status.trim().toLowerCase()
  if (s === 'registered' || s === 'enrolled') return 'Registered'
  if (s === 'admitted' || s === 'approved') return 'Admitted'
  if (s === 'rejected' || s === 'declined') return 'Rejected'
  return 'Pending'
}

export function generateAdmissionLetterRef(
  shortCode: string,
  appId: string,
  year = new Date().getFullYear()
): string {
  const cleanCode = shortCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'SCH'
  const suffix = appId.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || '001'
  return `${cleanCode}-ADM-${year}-${suffix}`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildAdmissionLetterHtml(input: AdmissionLetterData): string {
  const learnerLabel = escapeHtml(input.learnerTermSingular ?? 'Student')
  const schoolName = escapeHtml(input.schoolName)
  const motto = escapeHtml(input.schoolMotto)
  const session = escapeHtml(input.currentSession)
  const letterRef = escapeHtml(input.letterRef)
  const decisionDate = escapeHtml(input.decisionDate)
  const applicantName = escapeHtml(input.applicantName)
  const appId = escapeHtml(input.applicationId)
  const classOrProgramme = escapeHtml(input.classOrProgramme)
  const guardianName = escapeHtml(input.guardianName)
  const guardianPhone = input.guardianPhone ? escapeHtml(input.guardianPhone) : ''
  const studentNumber = input.studentNumber ? escapeHtml(input.studentNumber) : ''
  const decisionNote = input.decisionNote ? escapeHtml(input.decisionNote) : ''

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Admission Letter - ${applicantName}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 28px;
      line-height: 1.6;
      font-size: 13px;
    }
    .sheet { max-width: 720px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 10px; padding: 32px; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .school-name { font-size: 20px; font-weight: 800; margin: 0; letter-spacing: -0.02em; }
    .motto { font-size: 11px; color: #475569; margin: 2px 0 0; }
    .badge { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; background: #eff6ff; color: #1d4ed8; padding: 4px 10px; border-radius: 999px; border: 1px solid #bfdbfe; }
    .meta { display: flex; justify-content: space-between; font-size: 12px; color: #334155; margin-bottom: 18px; }
    .subject { font-size: 15px; font-weight: 700; text-transform: uppercase; text-decoration: underline; margin: 16px 0 12px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin: 16px 0; }
    .box ul { margin: 6px 0 0 18px; padding: 0; }
    .box li { margin-bottom: 4px; }
    .sig { margin-top: 32px; display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; }
    .sig-line { border-top: 1px solid #64748b; width: 210px; padding-top: 6px; font-size: 12px; }
    @media print { body { padding: 0; } .sheet { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="school-name">${schoolName}</h1>
        <p class="motto">${motto} · Academic Session: ${session}</p>
      </div>
      <span class="badge">Official Admission Letter</span>
    </div>

    <div class="meta">
      <div><strong>Letter Ref:</strong> ${letterRef}<br /><strong>Application ID:</strong> ${appId}</div>
      <div style="text-align:right"><strong>Decision Date:</strong> ${decisionDate}${
        studentNumber ? `<br /><strong>${learnerLabel} No:</strong> ${studentNumber}` : ''
      }</div>
    </div>

    <p>
      <strong>To:</strong> ${guardianName}${guardianPhone ? ` (${guardianPhone})` : ''}<br />
      <strong>Candidate:</strong> ${applicantName}
    </p>

    <p class="subject">RE: Offer of Admission into ${classOrProgramme}</p>

    <p>Dear ${guardianName},</p>

    <p>
      We are pleased to inform you that following consideration of the application submitted for
      <strong>${applicantName}</strong>, the Admissions Committee of <strong>${schoolName}</strong>
      has approved admission into <strong>${classOrProgramme}</strong> for the
      <strong>${session}</strong> academic session.
    </p>

    ${
      studentNumber
        ? `<p>Official Registration Number Assigned: <strong>${studentNumber}</strong>.</p>`
        : ''
    }
    ${
      decisionNote
        ? `<p><strong>Admissions Note:</strong> ${decisionNote}</p>`
        : ''
    }

    <div class="box">
      <strong>Next Stage — ${learnerLabel} Registration Checklist:</strong>
      <ul>
        <li>Present this Official Admission Letter at the Admissions &amp; Registrar desk.</li>
        <li>Complete full ${learnerLabel.toLowerCase()} biodata, medical &amp; emergency contact registration.</li>
        <li>Receive class/section placement and settle initial opening-term fees.</li>
      </ul>
    </div>

    <p>We look forward to welcoming ${applicantName} to ${schoolName}.</p>

    <div class="sig">
      <div class="sig-line">
        <strong>Head of Admissions / Registrar</strong><br />
        ${schoolName}
      </div>
      <div class="sig-line" style="text-align:right">
        <strong>Parent / Guardian Acceptance</strong><br />
        Signature &amp; Date
      </div>
    </div>
  </div>
</body>
</html>`
}

export function printAdmissionLetter(html: string): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (doc) {
    doc.open()
    doc.write(html)
    doc.close()
    setTimeout(() => {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
      setTimeout(() => iframe.remove(), 1200)
    }, 150)
    return
  }

  iframe.remove()
  window.print()
}

export function downloadAdmissionLetter(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
