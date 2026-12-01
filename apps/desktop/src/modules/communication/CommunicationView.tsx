import { useEffect, useState, type FormEvent } from "react";
import { MessageSquare } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type MessageTemplateView,
  type MessageView,
} from "../../services/ipc";

export function CommunicationView() {
  const [templates, setTemplates] = useState<MessageTemplateView[]>([]);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [t, m] = await Promise.all([
        empApi.listMessageTemplates(),
        empApi.listMessages(),
      ]);
      setTemplates(t);
      setMessages(m);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleDraft(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.createMessage({
        recipient_type: "guardian",
        channel: "print",
        subject: subject.trim() || null,
        body,
      });
      setSubject("");
      setBody("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-teal-600" />
          <span>Communication & Circulars (FR-090)</span>
        </h1>
        <p className="text-sm text-slate-600">
          Draft guardian notices and fee reminders offline for print or export.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleDraft}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
      >
        <input
          type="text"
          placeholder="Circular / Notice Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <textarea
          required
          rows={4}
          placeholder="Message body..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full rounded border border-slate-300 p-3 text-sm"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium"
          >
            Save Draft Notice
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
          >
            Print
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
        <div className="text-xs font-semibold uppercase text-slate-500">
          Drafted Notices ({messages.length}) · Saved Templates ({templates.length})
        </div>
        {messages.map((m) => (
          <div key={m.id} className="p-3 rounded bg-slate-50 border border-slate-200">
            <div className="font-semibold text-xs">
              {m.subject ?? "Notice"} · {m.channel} ({m.dispatch_status})
            </div>
            <p className="text-xs text-slate-700 mt-1">{m.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
