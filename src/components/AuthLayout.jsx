import { Link } from 'react-router-dom'
import { BadgeCheck, Lock, Sparkles } from 'lucide-react'
import Logo from './Logo'
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      {/* Brand panel (laptops only) */}
      <aside className="hidden flex-col justify-between bg-rose-600 p-12 text-white md:flex">
               <Link to="/"><Logo light size={34} /></Link>
        <div>
          <h2 className="max-w-md text-5xl font-extrabold leading-[1.05] tracking-tight">
            Real people.<br />Real reasons.<br />Real conversations.
          </h2>
          <ul className="mt-10 space-y-4 text-lg text-white/85">
            <li className="flex items-center gap-3"><BadgeCheck className="text-marigold-300" /> Every profile is selfie-verified</li>
            <li className="flex items-center gap-3"><Sparkles className="text-marigold-300" /> See why you match with someone</li>
            <li className="flex items-center gap-3"><Lock className="text-marigold-300" /> Photos stay private until you both reply</li>
          </ul>
        </div>
        <p className="text-sm text-white/60">Report, block and verification are always free.</p>
      </aside>

      {/* Form side */}
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
                    <Link to="/" className="inline-block md:hidden"><Logo /></Link>
          <h1 className="mt-8 text-4xl font-extrabold tracking-tight md:mt-0">{title}</h1>
          {subtitle && <p className="mt-2 text-lg text-rose-800/70">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}