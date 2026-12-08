export function LmstickLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14" fill="var(--color-cta)" />
      <path d="M16 2A14 14 0 0 1 30 16H16V2Z" fill="#60A5FA" />
      <path d="M16 16L25 26" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function SchoolBrandMark({
  shortCode,
  logoUrl,
  schoolName,
  className = 'h-7 w-7',
}: {
  shortCode: string
  logoUrl?: string
  schoolName: string
  className?: string
}) {
  if (logoUrl?.trim()) {
    return (
      <img
        src={logoUrl}
        alt={`${schoolName} logo`}
        className={`shrink-0 rounded-[var(--radius-sm)] object-cover ${className}`}
      />
    )
  }

  if (shortCode.toUpperCase() === 'LM') {
    return <LmstickLogo className={className} />
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-cta)] text-[10px] font-bold tracking-tight text-white shadow-xs ${className}`}
    >
      {shortCode.slice(0, 3).toUpperCase()}
    </div>
  )
}

export function StudentAvatar({
  className = 'h-20 w-20',
  photoUrl,
  name,
}: {
  className?: string
  photoUrl?: string
  name?: string
}) {
  if (photoUrl?.trim()) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-avatar-bg)] ${className}`}
      >
        <img
          src={photoUrl}
          alt={name ? `${name} portrait` : 'Student portrait'}
          className="h-full w-full object-cover"
        />
      </div>
    )
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-avatar-bg)] ${className}`}
    >
      <svg viewBox="0 0 80 80" fill="none" className="h-full w-full" role="img" aria-label={name ? `${name} portrait` : 'Student portrait'}>
        {/* Hair back */}
        <path
          d="M24 34C24 21 31 14 40 14C49 14 56 21 56 34V54H24V34Z"
          fill="#2B1E1A"
        />
        {/* Bun */}
        <circle cx="40" cy="12" r="7" fill="#2B1E1A" />
        {/* Shoulders / Shirt */}
        <path
          d="M19 80C19 64 28 57 40 57C52 57 61 64 61 80H19Z"
          fill="#F8FAFC"
        />
        {/* Collar */}
        <path d="M33 58L40 67L47 58" stroke="#CBD5E1" strokeWidth="2" fill="#E2E8F0" />
        {/* Neck */}
        <rect x="35" y="48" width="10" height="12" rx="4" fill="#F2C6A0" />
        {/* Face */}
        <ellipse cx="40" cy="36" rx="12" ry="14" fill="#F6D0B1" />
        {/* Bangs */}
        <path
          d="M28 33C29 22 35 19 40 19C45 19 51 22 52 33C48 28 43 26 40 26C37 26 32 28 28 33Z"
          fill="#2B1E1A"
        />
        {/* Eyes */}
        <circle cx="35.5" cy="36" r="1.5" fill="#1F2937" />
        <circle cx="44.5" cy="36" r="1.5" fill="#1F2937" />
        {/* Smile */}
        <path
          d="M36 42C37.5 44 42.5 44 44 42"
          stroke="#C27D5E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export function AdminAvatar({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#38BDF8] ring-2 ring-[var(--color-border-subtle)] ${className}`}
    >
      <svg viewBox="0 0 40 40" fill="none" className="h-full w-full" role="img" aria-label="Stevne Zone avatar">
        <circle cx="20" cy="15" r="7" fill="#F4C7A1" />
        <path d="M13 14C13 9 16 7 20 7C24 7 27 9 27 14C24 11 16 11 13 14Z" fill="#1E293B" />
        <path d="M8 40C8 31 13 26 20 26C27 26 32 31 32 40H8Z" fill="#1E40AF" />
        <circle cx="17.5" cy="15" r="1" fill="#111827" />
        <circle cx="22.5" cy="15" r="1" fill="#111827" />
      </svg>
    </div>
  )
}
