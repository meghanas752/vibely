// Small shared building blocks for the onboarding screens

export function StepHeader({ title, subtitle }) {
  return (
    <div>
      <h2 className="text-3xl font-extrabold tracking-tight">{title}</h2>
      {subtitle && <p className="mt-2 text-rose-800/70">{subtitle}</p>}
    </div>
  )
}

export function Chip({ selected, onClick, children, small = false }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`rounded-full border-2 font-semibold ${small ? 'px-3 py-1 text-sm' : 'px-4 py-2'} ${
        selected
          ? 'border-rose-600 bg-rose-600 text-white'
          : 'border-rose-100 bg-white text-rose-800 hover:border-rose-300'}`}>
      {children}
    </button>
  )
}

export function ErrorText({ children }) {
  if (!children) return null
  return <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{children}</p>
}