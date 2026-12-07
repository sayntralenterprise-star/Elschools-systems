import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowUp,
  Check,
  Copy,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { ManagedStudent } from '@/data/mockSchoolCore'
import { loadAiPreferences, type AiPreferences } from '@/lib/aiPreferences'
import { empBridge } from '@/services/empBridge'
import type { AiAgentCode, PreparedAiPreview } from '@/services/ipc'

interface AiAssistantModuleProps {
  students: ManagedStudent[]
  onOpenSettings?: () => void
  onNotice: (message: string) => void
}

const TOPICS: Array<{ code: AiAgentCode; label: string }> = [
  { code: 'admin', label: 'General' },
  { code: 'academic', label: 'Academics' },
  { code: 'finance', label: 'Finance' },
  { code: 'communication', label: 'Parent Messages' },
  { code: 'teaching', label: 'Lesson Prep' },
  { code: 'reporting', label: 'Reports' },
]

const STARTERS: Array<{ title: string; topic: AiAgentCode; prompt: string }> = [
  {
    title: 'Draft a polite fee reminder for a parent',
    topic: 'communication',
    prompt: 'Draft a polite reminder for a parent regarding their remaining Term 2 school fee balance.',
  },
  {
    title: "Summarize this term's class performance",
    topic: 'academic',
    prompt: "Summarize this term's class assessment performance and highlight subjects that may need extra support.",
  },
  {
    title: 'Write a school notice for upcoming exams',
    topic: 'communication',
    prompt: 'Write a clear, warm circular to parents and students announcing upcoming end-of-term examinations.',
  },
  {
    title: 'Prepare a short update for a PTA meeting',
    topic: 'reporting',
    prompt: 'Prepare a concise update for a PTA meeting covering attendance, academics, and upcoming priorities.',
  },
]

type ChatMessage =
  | {
      id: string
      role: 'user'
      text: string
    }
  | {
      id: string
      role: 'assistant'
      text: string
    }

interface PendingConfirmation {
  userMessageId: string
  rawPrompt: string
  preview: PreparedAiPreview
}

export function AiAssistantModule({
  students,
  onOpenSettings,
  onNotice,
}: AiAssistantModuleProps) {
  const { school } = useSchoolConfig()

  const [prefs, setPrefs] = useState<AiPreferences>(() =>
    loadAiPreferences(school.id, school.editionScope)
  )
  const [topic, setTopic] = useState<AiAgentCode>(prefs.defaultAgent)
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState<PendingConfirmation | null>(null)
  const [ecConfirmed, setEcConfirmed] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const endOfChatRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const nextPrefs = loadAiPreferences(school.id, school.editionScope)
    setPrefs(nextPrefs)
    setTopic(nextPrefs.defaultAgent)
  }, [school.id, school.editionScope])

  useEffect(() => {
    endOfChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, pending, thinking])

  const studentNames = useMemo(() => students.map((s) => s.name), [students])

  const runSend = async (rawText: string, selectedTopic: AiAgentCode) => {
    const trimmed = rawText.trim()
    if (!trimmed || thinking || pending) return

    const latestPrefs = loadAiPreferences(school.id, school.editionScope)
    setPrefs(latestPrefs)
    setErrorMsg('')
    setThinking(true)

    const userMsgId = `u-${Date.now()}`
    setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }])
    setPrompt('')

    try {
      const preview = await empBridge.prepareAiPreview({
        agent_code: selectedTopic,
        edition_domain: latestPrefs.editionDomain,
        prompt: trimmed,
        knownStudentNames: studentNames,
      })

      const needsEcAck =
        preview.requires_ec_acknowledgement && !latestPrefs.childPrivacyConfirmed

      if (!latestPrefs.askBeforeSending && !needsEcAck) {
        const res = await empBridge.executeAiQuery({
          agent_code: preview.agent_code as AiAgentCode,
          edition_domain: preview.edition_domain,
          prompt: preview.redacted_prompt,
          user_consented: true,
          child_privacy_acknowledged: preview.requires_ec_acknowledgement
            ? latestPrefs.childPrivacyConfirmed
            : false,
        })
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: res.response_text },
        ])
      } else {
        setEcConfirmed(!needsEcAck)
        setPending({
          userMessageId: userMsgId,
          rawPrompt: trimmed,
          preview,
        })
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== userMsgId))
      setPrompt(trimmed)
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      )
    } finally {
      setThinking(false)
    }
  }

  const handleConfirmPending = async () => {
    if (!pending || thinking) return
    setErrorMsg('')
    setThinking(true)
    try {
      const res = await empBridge.executeAiQuery({
        agent_code: pending.preview.agent_code as AiAgentCode,
        edition_domain: pending.preview.edition_domain,
        prompt: pending.preview.redacted_prompt,
        user_consented: true,
        child_privacy_acknowledged: pending.preview.requires_ec_acknowledgement
          ? ecConfirmed
          : false,
      })
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: res.response_text },
      ])
      setPending(null)
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete your request.'
      )
    } finally {
      setThinking(false)
    }
  }

  const handleCancelPending = () => {
    if (!pending) return
    setPrompt(pending.rawPrompt)
    setMessages((prev) => prev.filter((m) => m.id !== pending.userMessageId))
    setPending(null)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void runSend(prompt, topic)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void runSend(prompt, topic)
    }
  }

  const handleNewChat = () => {
    setMessages([])
    setPending(null)
    setErrorMsg('')
    setPrompt('')
  }

  const handleCopy = (id: string, text: string) => {
    try {
      void navigator.clipboard?.writeText(text)
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(id)
    onNotice('Copied response to clipboard.')
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev))
    }, 1800)
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-140px)] min-h-[540px] max-w-3xl flex-col">
      {/* Quiet Top Bar */}
      <div className="flex shrink-0 items-center justify-between py-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
          <span className="text-sm font-semibold text-[var(--color-ink)]">
            AI Assistant
          </span>
          <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-muted)]">
            Beta
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {(messages.length > 0 || pending) && (
            <button
              type="button"
              onClick={handleNewChat}
              disabled={thinking}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[var(--color-body)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New chat</span>
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="AI Assistant Settings"
              aria-label="Open AI Assistant settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
            >
              <Settings className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-2 py-6">
        {messages.length === 0 && !pending ? (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-accent)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              How can I help today?
            </h1>
            <p className="mt-1.5 text-xs text-[var(--color-muted)]">
              Ask a question, draft a parent message, or summarize school reports.
            </p>

            <div className="mt-7 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
              {STARTERS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => {
                    setTopic(item.topic)
                    void runSend(item.prompt, item.topic)
                  }}
                  className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3 text-xs font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-surface-stripe)]"
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl bg-[#0F2744] px-4 py-2.5 text-[13px] leading-relaxed text-white">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-accent)]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-[var(--color-ink)]">
                      {msg.text}
                    </pre>
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.text)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#15803D]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            )}

            {/* Plain-English Confirmation (only shown if enabled in Settings or EC check needed) */}
            {pending && (
              <div className="ml-9 max-w-lg rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs shadow-xs">
                <p className="font-semibold text-[var(--color-ink)]">Ready to send?</p>
                <p className="mt-1 leading-relaxed text-[var(--color-muted)]">
                  Student names and contact details are hidden automatically for your privacy.
                </p>

                {pending.preview.requires_ec_acknowledgement && !prefs.childPrivacyConfirmed && (
                  <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-[var(--color-ink)]">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={ecConfirmed}
                      onChange={(e) => setEcConfirmed(e.target.checked)}
                    />
                    <span>
                      Confirm no child health notes, allergies, or photos are included.
                    </span>
                  </label>
                )}

                <div className="mt-3.5 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={
                      thinking ||
                      (pending.preview.requires_ec_acknowledgement && !ecConfirmed)
                    }
                    onClick={() => void handleConfirmPending()}
                  >
                    Send
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={thinking}
                    onClick={handleCancelPending}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {thinking && (
              <div className="flex items-center gap-3 text-xs text-[var(--color-muted)]">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-accent)]">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                </div>
                <span>Thinking...</span>
              </div>
            )}

            <div ref={endOfChatRef} />
          </div>
        )}
      </div>

      {/* Inline Error Alert */}
      {errorMsg && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-[var(--color-danger-soft)] px-3.5 py-2 text-xs text-[var(--color-danger)]">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Dismiss message"
            className="rounded p-0.5 hover:bg-red-200/40"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Minimalist Bottom Composer */}
      <form onSubmit={handleSubmit} className="shrink-0 pt-2 pb-1">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 shadow-sm transition-colors focus-within:border-[var(--color-ink)]/35">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={Boolean(pending) || thinking}
            placeholder="Message AI Assistant..."
            className="w-full resize-none bg-transparent text-[13px] text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none disabled:opacity-60"
          />

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <select
              aria-label="Conversation topic"
              value={topic}
              disabled={Boolean(pending) || thinking}
              onChange={(e) => setTopic(e.target.value as AiAgentCode)}
              className="h-7 rounded-lg bg-[var(--color-surface-stripe)] px-2.5 text-[11px] font-medium text-[var(--color-body)] focus:outline-none"
            >
              {TOPICS.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={!prompt.trim() || Boolean(pending) || thinking}
              aria-label="Send message"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0F2744] text-white transition-opacity hover:bg-[#193556] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] text-[var(--color-muted)]">
          AI can make mistakes. Please review important details before sharing.
        </p>
      </form>
    </div>
  )
}
