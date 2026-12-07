import { describe, expect, it } from 'vitest'
import {
  buildAdmissionLetterHtml,
  generateAdmissionLetterRef,
  normalizeAdmissionStage,
} from './admissionLetter'

describe('admissionLetter workflow helpers', () => {
  it('normalizes legacy and simplified stages cleanly', () => {
    expect(normalizeAdmissionStage('Pending')).toBe('Pending')
    expect(normalizeAdmissionStage('Pending Review')).toBe('Pending')
    expect(normalizeAdmissionStage('Documents Verified')).toBe('Pending')
    expect(normalizeAdmissionStage('Approved')).toBe('Admitted')
    expect(normalizeAdmissionStage('Admitted')).toBe('Admitted')
    expect(normalizeAdmissionStage('Rejected')).toBe('Rejected')
    expect(normalizeAdmissionStage('Enrolled')).toBe('Registered')
    expect(normalizeAdmissionStage('Registered')).toBe('Registered')
  })

  it('generates standardized admission letter references', () => {
    expect(generateAdmissionLetterRef('lm', 'APP-104', 2026)).toBe('LM-ADM-2026-APP104')
    expect(generateAdmissionLetterRef('GH-Kla', 'app_22', 2026)).toBe('GHKLA-ADM-2026-APP22')
  })

  it('builds escaped printable HTML admission letter containing candidate, class, and ref', () => {
    const html = buildAdmissionLetterHtml({
      letterRef: 'LM-ADM-2026-APP105',
      decisionDate: '2026-12-06',
      schoolName: 'Greenhill <Primary> School',
      schoolMotto: 'Strive & Excel',
      currentSession: '2026 Term 1',
      applicantName: 'Grace <Namono>',
      applicationId: 'APP-105',
      classOrProgramme: 'Primary 4',
      guardianName: 'Sarah Namono',
      guardianPhone: '+256 700 123456',
      learnerTermSingular: 'Pupil',
      studentNumber: 'GH-2026-2160',
    })

    expect(html).toContain('LM-ADM-2026-APP105')
    expect(html).toContain('Greenhill &lt;Primary&gt; School')
    expect(html).toContain('Grace &lt;Namono&gt;')
    expect(html).toContain('Primary 4')
    expect(html).toContain('GH-2026-2160')
    expect(html).toContain('Pupil Registration Checklist')
  })
})
