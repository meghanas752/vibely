import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Crown, Heart, Lock, Shield, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import NavBar from '../components/NavBar'

const PLANS = [
  { id: 'monthly', name: 'Monthly', price: 249, per: 'per month', note: null },
  { id: 'quarterly', name: '3 months', price: 599, per: '₹200 per month', note: 'Best value: save 20%' },
]

const PREMIUM_BENEFITS = [
  { icon: Sparkles, title: 'Unlimited likes', text: 'Free accounts get 10 likes a day. Premium removes the limit.' },
  { icon: Heart, title: 'See who likes you', text: 'Everyone who already liked you, ready to match instantly.' },
]

const ALWAYS_FREE = [
  'Selfie verification and the Verified badge',
  'Chat, conversation starters and read receipts',
  'Report, block and every safety tool',
  'Your vibe score and “Why you vibe”',
]

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true)
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

async function callFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    const details = await error.context?.json?.().catch(() => null)
    throw new Error(details?.error ?? error.message)
  }
  return data
}

export default function Premium() {
  const { user } = useAuth()
  const [isPremium, setIsPremium] = useState(null)
  const [plan, setPlan] = useState('quarterly')
  const [checkout, setCheckout] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('is_premium').eq('id', user.id).single()
      .then(({ data }) => setIsPremium(!!data?.is_premium))
  }, [user.id])

  const selected = PLANS.find((p) => p.id === plan)

  async function pay() {
    setPaying(true)
    setError('')
    try {
      if (!(await loadRazorpay())) throw new Error('The payment window couldn’t load. Check your connection and try again.')
      const order = await callFunction('create-order', { plan })
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'Vibely',
        description: `Premium, ${selected.name}`,
        prefill: { email: user.email },
        theme: { color: '#5b2a86' },
        handler: async (response) => {
          try {
            await callFunction('verify-payment', response)
            setIsPremium(true)
            setCheckout(false)
          } catch (err) {
            setError(err.message)
          } finally {
            setPaying(false)
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      })
      rzp.on('payment.failed', (r) => {
        setError(r.error?.description ?? 'The payment didn’t go through. Try again or use another method.')
        setPaying(false)
      })
      rzp.open()
    } catch (err) {
      setError(err.message)
      setPaying(false)
    }
  }

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-lg space-y-6 px-4 pb-10 pt-6 md:max-w-3xl">

        {/* Hero */}
        <section className="relative overflow-hidden rounded-[1.75rem] bg-rose-600 p-8 text-white md:p-10">
          <Crown size={36} className="text-marigold-300" />
          <h1 className="mt-4 max-w-md text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
            {isPremium ? 'You’re Premium' : 'More great people, less waiting'}
          </h1>
          <p className="mt-3 max-w-md text-lg text-white/80">
            {isPremium
                           ? 'Enjoy unlimited likes and see everyone who likes you.'
              : 'Premium adds convenience. Safety and talking to your matches are always free.'}
          </p>
          {isPremium && (
            <Link to="/likes" className="mt-6 inline-flex items-center gap-2 rounded-full bg-marigold-400 px-6 py-3 font-bold text-rose-900 hover:bg-marigold-300">
              <Heart size={18} fill="currentColor" /> See who likes you
            </Link>
          )}
        </section>

        {/* Benefits */}
        <section className="grid gap-4 md:grid-cols-2">
          {PREMIUM_BENEFITS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card flex gap-4 p-6">
              <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-marigold-300 text-rose-900">
                <Icon size={22} />
              </span>
              <div>
                <h2 className="text-lg font-bold">{title}</h2>
                <p className="text-rose-800/70">{text}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Plans */}
        {isPremium === false && (
          <section className="card p-6 md:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight">Choose your plan</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2" role="radiogroup" aria-label="Plans">
              {PLANS.map((p) => {
                const active = plan === p.id
                return (
                  <button key={p.id} type="button" role="radio" aria-checked={active} onClick={() => setPlan(p.id)}
                    className={`relative rounded-2xl border-2 p-5 text-left ${
                      active ? 'border-rose-600 bg-rose-50' : 'border-rose-100 hover:border-rose-300'}`}>
                    {p.note && (
                      <span className="absolute -top-3 left-4 rounded-full bg-marigold-400 px-3 py-0.5 text-xs font-bold text-rose-900">
                        {p.note}
                      </span>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold">{p.name}</span>
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                        active ? 'border-rose-600 bg-rose-600 text-white' : 'border-rose-200'}`}>
                        {active && <Check size={14} strokeWidth={3} />}
                      </span>
                    </div>
                    <p className="mt-3 text-4xl font-extrabold tracking-tight">₹{p.price}</p>
                    <p className="text-sm text-rose-800/60">{p.per}</p>
                  </button>
                )
              })}
            </div>
            <p className="mt-4 text-sm text-rose-800/60">🎓 eLitmus test-takers get 30% off at launch.</p>
            <button onClick={() => setCheckout(true)} className="btn-primary mt-6 w-full py-4 text-lg">
              Continue with {selected.name} for ₹{selected.price}
            </button>
          </section>
        )}

        {/* Always free */}
        <section className="card p-6 md:p-8">
          <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <Shield size={22} className="text-rose-600" /> Always free, for everyone
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {ALWAYS_FREE.map((item) => (
              <li key={item} className="flex gap-3">
                <Check size={20} className="mt-0.5 flex-shrink-0 text-rose-600" /> <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-rose-800/60">We never charge for safety or for talking to your matches.</p>
        </section>
      </main>

      {/* Checkout summary */}
      {checkout && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-rose-900/60 sm:items-center sm:px-4">
          <div className="w-full max-w-md space-y-4 rounded-t-[1.75rem] bg-white p-6 sm:rounded-[1.75rem] sm:p-8">
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-center text-sm font-semibold text-amber-900">
              Test mode: choose Netbanking, any bank, then Success. No real money is charged.
            </p>
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-bold">Vibely Premium, {selected.name}</h2>
              <p className="text-3xl font-extrabold tracking-tight">₹{selected.price}</p>
            </div>
            <p className="flex gap-2 text-sm text-rose-800/70">
              <Lock size={16} className="mt-0.5 flex-shrink-0" />
              Secure payment by Razorpay (UPI, cards, netbanking). We confirm the payment on our server before Premium starts. Your card and UPI details never reach Vibely.
            </p>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <div className="flex gap-3">
              <button onClick={() => setCheckout(false)} disabled={paying} className="btn-secondary flex-1">Cancel</button>
              <button onClick={pay} disabled={paying} className="btn-primary flex-1">
                {paying ? 'Processing…' : `Pay ₹${selected.price}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}