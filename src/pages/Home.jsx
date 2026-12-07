import { Link } from 'react-router-dom'
import { HandHeart, Lock, MessageCircleHeart, ShieldCheck, Sparkles } from 'lucide-react'
import Logo from '../components/Logo'
const STEPS = [
  { icon: ShieldCheck, title: 'Get verified', text: 'A quick live selfie in a random pose keeps every profile real. Unverified profiles never appear to anyone.' },
  { icon: Sparkles, title: 'Browse by compatibility', text: 'People are ranked by values, intent and interests, and we show you why you’d click. 10 likes a day keeps every like meaningful.' },
  { icon: MessageCircleHeart, title: 'Talk before photos', text: 'Photos unlock once you’ve both replied. Either of you can say hi first.' },
  { icon: HandHeart, title: 'No ghosting', text: 'Up to 3 open chats at a time, and a kind goodbye when it’s not a fit.' },
]

function HeroCard() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      {/* Marigold card peeking out behind */}
      <div aria-hidden="true" className="absolute inset-0 translate-x-5 translate-y-5 rotate-6 rounded-[2rem] bg-marigold-400/70" />

      <article className="hero-card relative overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-rose-900/10">
        <div className="relative h-56 overflow-hidden">
          <div className="absolute inset-0 scale-110 blur-2xl"
            style={{ background: 'radial-gradient(circle at 30% 35%, #f6b73c 0, transparent 45%), radial-gradient(circle at 70% 65%, #7e48b8 0, transparent 55%), #dcc9ef' }} />
          <span className="absolute left-4 top-4 rounded-full bg-marigold-400 px-3 py-1 text-sm font-bold text-rose-900">86% vibe</span>
          <span className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/85 px-3 py-1 text-xs font-medium text-rose-900">
            <Lock size={12} /> Photos unlock when you both reply
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Riya, 24</h2>
            <p className="text-sm text-rose-800/70">Koramangala, Bengaluru, looking for something serious</p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-4">
            <p className="flex items-center gap-1.5 text-sm font-bold text-rose-700"><Sparkles size={14} /> Why you vibe</p>
            <ul className="mt-2 space-y-1 text-sm">
              <li>You both want kids someday</li>
              <li>You both talk things out right away</li>
              <li>You both love trekking and filter coffee</li>
            </ul>
          </div>
          <div className="border-l-4 border-marigold-400 pl-4">
            <p className="text-sm font-semibold text-rose-800/60">A perfect Sunday for me is...</p>
            <p className="mt-1 leading-snug">Nandi Hills at sunrise, then a very long nap.</p>
          </div>
        </div>
      </article>
    </div>
  )
}

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
               <Logo />
        <Link to="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100">Log in</Link>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-6 pb-20 pt-4 md:grid-cols-2 md:pt-10">
          <div>
            <h1 className="text-5xl font-extrabold leading-[1.02] tracking-tight md:text-7xl">
              Swipe less.<br />Talk more.
            </h1>
            <p className="mt-6 max-w-md text-lg text-rose-800/80">
             Vibely shows you verified people ranked by how well you’d click, tells you why, and keeps photos hidden until you’ve both said something real.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="rounded-full bg-rose-600 px-7 py-3 font-semibold text-white hover:bg-rose-700">
                Create your profile
              </Link>
              <Link to="/login" className="rounded-full border-2 border-rose-200 px-7 py-3 font-semibold text-rose-700 hover:border-rose-300">
                I have an account
              </Link>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-rose-800/70">
              <ShieldCheck size={16} /> Every profile is selfie-verified. Safety tools are always free.
            </p>
          </div>
          <HeroCard />
        </section>

        {/* How it works: a real sequence, so the steps are numbered */}
        <section className="bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">How Vibely works</h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <li key={title}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                      <Icon size={22} />
                    </span>
                    <span className="text-sm font-bold text-rose-400">Step {i + 1}</span>
                  </div>
                  <h3 className="mt-4 text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-rose-800/75">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Closing call to action */}
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Your next good conversation is five picks away.</h2>
          <Link to="/signup" className="mt-8 inline-block rounded-full bg-rose-600 px-8 py-3 font-semibold text-white hover:bg-rose-700">
            Create your profile
          </Link>
        </section>
      </main>

      <footer className="border-t border-rose-100 py-8 text-center text-sm text-rose-800/60">
        <Link to="/privacy" className="hover:text-rose-700">Privacy</Link>
        <span className="mx-3">|</span>
        <Link to="/terms" className="hover:text-rose-700">Terms</Link>
      </footer>
    </div>
  )
}   