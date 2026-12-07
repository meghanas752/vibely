import { useId } from 'react'

// Two circles: the overlap is your "vibe", the things two people share
export default function Logo({ size = 30, showName = true, light = false }) {
  const clipId = `vibely-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <clipPath id={clipId}><circle cx="12" cy="16" r="9" /></clipPath>
        </defs>
        <circle cx="12" cy="16" r="9" fill={light ? '#ffffff' : '#5b2a86'} />
        <circle cx="20" cy="16" r="9" fill="#f6b73c" />
        <circle cx="20" cy="16" r="9" fill="#2b1838" clipPath={`url(#${clipId})`} />
      </svg>
      {showName && (
        <span className={`text-2xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-rose-600'}`}>Vibely</span>
      )}
    </span>
  )
}