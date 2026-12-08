import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface FormFeedbackState {
  type: 'error' | 'success'
  title: string
  details?: string[]
}

interface FormFeedbackBannerProps {
  feedback: FormFeedbackState | null
  className?: string
}

export function FormFeedbackBanner({ feedback, className }: FormFeedbackBannerProps) {
  if (!feedback) return null

  const isError = feedback.type === 'error'

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={cn(
        'flex items-start gap-2.5 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-xs',
        isError
          ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
          : 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]',
        className
      )}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold leading-snug">{feedback.title}</p>
        {feedback.details && feedback.details.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug">
            {feedback.details.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
