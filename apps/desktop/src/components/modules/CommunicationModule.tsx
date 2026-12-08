import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Clock, Megaphone, MessageSquare, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDialog, useConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { KpiCard, KpiCardGrid } from '@/components/ui/kpi-card'
import { ModuleHeader, SurfaceCard } from '@/components/ui/surface-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NOTICE_BOARD_ITEMS } from '@/data/mockOverview'
import {
  INITIAL_INQUIRIES,
  INITIAL_MESSAGES,
  type CommunicationMessage,
  type ParentInquiry,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface NoticeEntry {
  id: string
  date: string
  badgeColor: string
  title: string
  author: string
  timeAgo: string
}

interface CommunicationModuleProps {
  initialTab?: 'notices' | 'broadcast' | 'inquiries'
  onNavigateHome?: () => void
  onNotice: (message: string) => void
}

export function CommunicationModule({
  initialTab = 'broadcast',
  onNavigateHome,
  onNotice,
}: CommunicationModuleProps) {
  const [tab, setTab] = useState<'notices' | 'broadcast' | 'inquiries'>(initialTab)
  const { confirm, confirmDialogProps } = useConfirmDialog()
  const [messages, setMessages] = useState<CommunicationMessage[]>(INITIAL_MESSAGES)
  const [inquiries, setInquiries] = useState<ParentInquiry[]>(INITIAL_INQUIRIES)
  const [notices, setNotices] = useState<NoticeEntry[]>(() => [...NOTICE_BOARD_ITEMS])
  const [selectedInquiryId, setSelectedInquiryId] = useState(INITIAL_INQUIRIES[0]?.id ?? '')
  const [replyText, setReplyText] = useState('')

  const [channel, setChannel] = useState<'SMS' | 'Email' | 'WhatsApp'>('WhatsApp')
  const [category, setCategory] = useState<
    'Fee Reminder' | 'Attendance Alert' | 'Academic Update' | 'Circular'
  >('Fee Reminder')
  const [recipientGroup, setRecipientGroup] = useState('Grade 11 Parents')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')

  const [noticeTitle, setNoticeTitle] = useState('')
  const [noticeBadgeColor, setNoticeBadgeColor] = useState('#4C4AE6')
  const [editingNotice, setEditingNotice] = useState<NoticeEntry | null>(null)
  const [editNoticeTitle, setEditNoticeTitle] = useState('')
  const [editNoticeColor, setEditNoticeColor] = useState('#4C4AE6')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const activeInquiry = inquiries.find((i) => i.id === selectedInquiryId) ?? inquiries[0]

  const handleBroadcast = (e: FormEvent) => {
    e.preventDefault()
    if (!subject.trim() || !body.trim()) {
      onNotice('Cannot send broadcast: both Subject and Message Body are required.')
      return
    }
    const next: CommunicationMessage = {
      id: `MSG-${messages.length + 1}`,
      recipientGroup,
      channel,
      category,
      subject: subject.trim(),
      preview: body.trim(),
      sentAt: 'Just now',
      deliveredCount: 42,
    }
    setMessages((prev) => [next, ...prev])
    setSubject('')
    setBody('')
    onNotice(`Broadcast submitted successfully: sent ${channel} ${category} to ${recipientGroup}.`)
  }

  const handlePostNotice = (e: FormEvent) => {
    e.preventDefault()
    if (!noticeTitle.trim()) {
      onNotice('Cannot publish notice: enter a notice title first.')
      return
    }
    setNotices((prev) => [
      {
        id: `n-${prev.length + 1}`,
        date: '15 April, 2025',
        badgeColor: noticeBadgeColor,
        title: noticeTitle.trim(),
        author: 'Stevne Zone',
        timeAgo: 'Just now',
      },
      ...prev,
    ])
    setNoticeTitle('')
    onNotice('Published notice to Notice Board.')
  }

  const handleSaveEditedNotice = (e: FormEvent) => {
    e.preventDefault()
    if (!editingNotice || !editNoticeTitle.trim()) {
      onNotice('Cannot update notice: enter a notice title before saving.')
      return
    }
    setNotices((prev) =>
      prev.map((n) =>
        n.id === editingNotice.id
          ? { ...n, title: editNoticeTitle.trim(), badgeColor: editNoticeColor }
          : n
      )
    )
    setEditingNotice(null)
    onNotice('Updated notice board entry.')
  }

  const handleSendReply = (e: FormEvent) => {
    e.preventDefault()
    if (!replyText.trim() || !activeInquiry) {
      onNotice('Cannot send reply: enter a reply message first.')
      return
    }
    setInquiries((prev) =>
      prev.map((inq) =>
        inq.id === activeInquiry.id
          ? {
              ...inq,
              status: 'Resolved',
              messages: [
                ...inq.messages,
                { sender: 'School', text: replyText.trim(), time: 'Just now' },
              ],
            }
          : inq
      )
    )
    setReplyText('')
    onNotice(`Replied to ${activeInquiry.parentName}.`)
  }

  const openInquiriesCount = inquiries.filter((i) => i.status !== 'Resolved').length
  const resolvedInquiriesCount = inquiries.filter((i) => i.status === 'Resolved').length

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Communication Management"
        breadcrumb={{ current: 'Communication', onHome: onNavigateHome }}
      />

      <KpiCardGrid ariaLabel="Communication metrics">
        <KpiCard label="Broadcasts Sent" value={messages.length} icon={Send} tone="blue" />
        <KpiCard label="Active Notices" value={notices.length} icon={Megaphone} tone="violet" />
        <KpiCard label="Open Inquiries" value={openInquiriesCount} icon={Clock} tone="amber" />
        <KpiCard label="Resolved" value={resolvedInquiriesCount} icon={CheckCircle2} tone="emerald" />
      </KpiCardGrid>

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as 'notices' | 'broadcast' | 'inquiries')}
      >
        <TabsList className="border-b-0 pb-0" aria-label="Communication sections">
          <TabsTrigger value="broadcast">Send Notification &amp; Log</TabsTrigger>
          <TabsTrigger value="inquiries">Two-Way Parent Inquiries</TabsTrigger>
          <TabsTrigger value="notices">Notice Board &amp; Circulars</TabsTrigger>
        </TabsList>

        <TabsContent value="broadcast" className="mt-4">
          <SurfaceCard as="section">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <form onSubmit={handleBroadcast} className="space-y-3 lg:col-span-5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Channel</label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as 'SMS' | 'Email' | 'WhatsApp')}
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="SMS">SMS</option>
                      <option value="Email">Email</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Category</label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(
                          e.target.value as
                            | 'Fee Reminder'
                            | 'Attendance Alert'
                            | 'Academic Update'
                            | 'Circular'
                        )
                      }
                      className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                    >
                      <option value="Fee Reminder">Fee Reminder</option>
                      <option value="Attendance Alert">Attendance Alert</option>
                      <option value="Academic Update">Academic Update</option>
                      <option value="Circular">Circular</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Recipient Group</label>
                  <select
                    value={recipientGroup}
                    onChange={(e) => setRecipientGroup(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  >
                    <option>Grade 11 Parents</option>
                    <option>All School Staff & Parents</option>
                    <option>Parents with Fee Arrears</option>
                    <option>Science Section A</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Subject / Headline</label>
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Term 2 Report Cards Ready"
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Message</label>
                  <textarea
                    required
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write announcement or reminder..."
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-xs"
                  />
                </div>

                <Button type="submit" variant="primary" size="sm" className="h-9 w-full">
                  <Send className="h-3.5 w-3.5" />
                  Send via {channel}
                </Button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
                  Recent Dispatches
                </h2>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--color-ink)]">{msg.subject}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
                          {msg.channel}
                        </span>
                        <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-body)]">
                          {msg.category}
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete dispatch ${msg.subject}`}
                          onClick={() => {
                            confirm({
                              title: 'Remove Broadcast Log?',
                              description: `Remove "${msg.subject}" from broadcast history?`,
                              confirmLabel: 'Yes, Remove',
                              onConfirm: () => {
                                setMessages((prev) => prev.filter((m) => m.id !== msg.id))
                                onNotice(`Removed dispatch "${msg.subject}".`)
                              },
                            })
                          }}
                          className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[var(--color-body)]">{msg.preview}</p>
                    <p className="mt-1.5 text-[10px] text-[var(--color-muted)]">
                      {msg.recipientGroup} · {msg.deliveredCount} delivered · {msg.sentAt}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="inquiries" className="mt-4">
          <SurfaceCard as="section">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                {inquiries.map((inq) => (
                  <button
                    key={inq.id}
                    type="button"
                    onClick={() => setSelectedInquiryId(inq.id)}
                    className={cn(
                      'w-full rounded-[var(--radius-md)] border p-3 text-left text-xs transition-colors',
                      activeInquiry?.id === inq.id
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60'
                        : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-muted)]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--color-ink)]">{inq.parentName}</span>
                      <span className="text-[10px] text-[var(--color-muted)]">{inq.channel}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--color-body)]">
                      {inq.subject}
                    </p>
                  </button>
                ))}
              </div>

              <div className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 lg:col-span-8">
                {activeInquiry && (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-2.5">
                        <div>
                          <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
                            <MessageSquare className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                            {activeInquiry.subject}
                          </p>
                          <p className="text-[11px] text-[var(--color-muted)]">
                            {activeInquiry.parentName} (Parent of {activeInquiry.studentName})
                          </p>
                        </div>
                        <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                          {activeInquiry.status}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {activeInquiry.messages.map((m, i) => (
                          <div
                            key={i}
                            className={cn(
                              'max-w-[85%] rounded-[var(--radius-md)] px-3 py-2 text-xs',
                              m.sender === 'School'
                                ? 'ml-auto bg-[var(--color-accent)] text-white'
                                : 'bg-[var(--color-surface)] text-[var(--color-ink)]'
                            )}
                          >
                            <p>{m.text}</p>
                            <p
                              className={cn(
                                'mt-1 text-[10px]',
                                m.sender === 'School' ? 'text-white/75' : 'text-[var(--color-muted)]'
                              )}
                            >
                              {m.sender} · {m.time}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={handleSendReply} className="mt-4 flex gap-2">
                      <input
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`Reply via ${activeInquiry.channel}...`}
                        className="h-9 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                      />
                      <Button type="submit" size="sm" variant="primary" className="h-9 px-4">
                        Reply
                      </Button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </SurfaceCard>
        </TabsContent>

        <TabsContent value="notices" className="mt-4">
          <SurfaceCard as="section">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <form
                onSubmit={handlePostNotice}
                className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 lg:col-span-5"
              >
                <h2 className="flex items-center gap-2 text-xs font-bold text-[var(--color-ink)]">
                  <Megaphone className="h-4 w-4 text-[var(--color-accent)]" />
                  Post New Notice
                </h2>
                <div>
                  <label className="mb-1 block text-xs font-medium">Notice Text</label>
                  <textarea
                    required
                    rows={3}
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    placeholder="Enter school announcement or circular..."
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Tag Color</label>
                  <select
                    value={noticeBadgeColor}
                    onChange={(e) => setNoticeBadgeColor(e.target.value)}
                    className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  >
                    <option value="#4C4AE6">Indigo (Academic)</option>
                    <option value="#2DD4BF">Teal (General)</option>
                    <option value="#FACC15">Amber (Reminder)</option>
                    <option value="#EC4899">Pink (Urgent)</option>
                  </select>
                </div>
                <Button type="submit" size="sm" variant="primary" className="h-9 w-full">
                  <Plus className="h-3.5 w-3.5" />
                  Publish Notice
                </Button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
                  Published Notices ({notices.length})
                </h2>
                {notices.map((item) => (
                  <article
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5 text-xs"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                          style={{ backgroundColor: item.badgeColor }}
                        >
                          {item.date}
                        </span>
                        <span className="text-[11px] text-[var(--color-muted)]">
                          {item.author} · {item.timeAgo}
                        </span>
                      </div>
                      <p className="leading-relaxed text-[var(--color-ink)]">{item.title}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit notice ${item.id}`}
                        onClick={() => {
                          setEditingNotice(item)
                          setEditNoticeTitle(item.title)
                          setEditNoticeColor(item.badgeColor)
                        }}
                        className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete notice ${item.id}`}
                        onClick={() => {
                          confirm({
                            title: 'Delete Notice?',
                            description: `Remove "${item.title}" from the Notice Board?`,
                            confirmLabel: 'Yes, Delete',
                            onConfirm: () => {
                              setNotices((prev) => prev.filter((n) => n.id !== item.id))
                              onNotice('Removed notice from Notice Board.')
                            },
                          })
                        }}
                        className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
                {notices.length === 0 && (
                  <EmptyState
                    compact
                    bordered
                    icon={Megaphone}
                    title="No notices published yet"
                    description="Publish circulars, exam dates, or PTA announcements for staff and parents."
                  />
                )}
              </div>
            </div>
          </SurfaceCard>
        </TabsContent>
      </Tabs>

      {/* Edit Notice Dialog */}
      <Dialog open={Boolean(editingNotice)} onOpenChange={(o) => !o && setEditingNotice(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Notice</DialogTitle>
            <DialogDescription>Update notice board circular details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEditedNotice} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Notice Text *</label>
              <textarea
                required
                rows={3}
                value={editNoticeTitle}
                onChange={(e) => setEditNoticeTitle(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Tag Color</label>
              <select
                value={editNoticeColor}
                onChange={(e) => setEditNoticeColor(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              >
                <option value="#4C4AE6">Indigo (Academic)</option>
                <option value="#2DD4BF">Teal (General)</option>
                <option value="#FACC15">Amber (Reminder)</option>
                <option value="#EC4899">Pink (Urgent)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditingNotice(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary">
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog {...confirmDialogProps} />
    </div>
  )
}
