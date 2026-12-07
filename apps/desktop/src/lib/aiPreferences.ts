import type { AiAgentCode } from '@/services/ipc'

export interface AiPreferences {
  defaultAgent: AiAgentCode
  editionDomain: string
  askBeforeSending: boolean
  childPrivacyConfirmed: boolean
}

export function getDefaultAiPreferences(editionScope: string): AiPreferences {
  return {
    defaultAgent: 'academic',
    editionDomain: editionScope === 'institution_suite' ? 'secondary' : editionScope,
    askBeforeSending: false,
    childPrivacyConfirmed: false,
  }
}

export function loadAiPreferences(schoolId: string, editionScope: string): AiPreferences {
  const defaults = getDefaultAiPreferences(editionScope)
  try {
    const raw = localStorage.getItem(`emp_ai_prefs_v1_${schoolId}`)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<AiPreferences>
    return {
      defaultAgent: parsed.defaultAgent ?? defaults.defaultAgent,
      editionDomain: parsed.editionDomain ?? defaults.editionDomain,
      askBeforeSending: Boolean(parsed.askBeforeSending),
      childPrivacyConfirmed: Boolean(parsed.childPrivacyConfirmed),
    }
  } catch {
    return defaults
  }
}

export function saveAiPreferences(schoolId: string, prefs: AiPreferences): void {
  try {
    localStorage.setItem(`emp_ai_prefs_v1_${schoolId}`, JSON.stringify(prefs))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('emp:ai-prefs-changed'))
    }
  } catch {
    // ignore storage quota errors
  }
}
