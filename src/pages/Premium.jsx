import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import NavBar from '../components/NavBar'

const PLANS = [
  { id: 'monthly', name: 'Monthly', price: 249, per: '/month', note: '' },
  { id: 'quarterly', name: '3 months', price: 599, per: ' total', note: 'Save 20% · ₹200/month' },
]

const PREMIUM_BENEFITS = [
  '10 curated picks every day (instead of 5)',
  'See everyone who already liked you, and like them back instantly',
]

const ALWAYS_FREE = [
  'Verification and the Verified badge',
  'Chat, conversation starters and read receipts',
  'Report, block and safety tools',
  'Your compatibility score and "Why you vibe"',
]

// Load Razorpay's checkout script only when the user is about to pay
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

// Call an Edge Function and show its real error message if it fails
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
      if (!(await loadRazorpay())) throw new Error('Could not load the payment window. Check your internet.')

      // 1. Server creates the order and decides the price
      const order = await callFunction('create-order', { plan })

      // 2. Open Razorpay Checkout
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'Vibely',
        description: `Premium, ${selected.name}`,
        prefill: { email: user.email },
        theme: { color: '#e11d48' },

        // 3. Payment succeeded → server verifies it → Premium activated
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
        modal: { ondismiss: () => setPaying(false) },   // user closed the popup
      })

      rzp.on('payment.failed', (r) => {
        setError(r.error?.description ?? 'Payment failed. Please try again.')
        setPaying(false)
      })

      rzp.open()
    } catch (err) {
      setError(err.message)
      setPaying(false)
    }
  }

  return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-lg space-y-5 px-4 py-6">
        <div className="rounded-2xl bg-gradient-to-br from-rose-600 to-pink-500 p-6 text-white shadow">
          <p className="text-sm font-semibold uppercase tracking-wide opacity-80">Vibely Premium</p>
          <h1 className="mt-1 text-2xl font-bold">More great people, less waiting</h1>
          {isPremium && <p className="mt-3 rounded-lg bg-white/20 p-2 text-sm">✨ You're Premium. Enjoy!</p>}
        </div>

        <section className="rounded-2xl bg-white p-5 shadow">
          <h2 className="font-semibold text-gray-800">Premium gives you</h2>
          <ul className="mt-2 space-y-1 text-gray-700">
            {PREMIUM_BENEFITS.map((b) => <li key={b}>⭐ {b}</li>)}
          </ul>
          <h2 className="mt-4 font-semibold text-gray-800">Always free for everyone</h2>
          <ul className="mt-2 space-y-1 text-sm text-gray-600">
            {ALWAYS_FREE.map((b) => <li key={b}>✓ {b}</li>)}
          </ul>
          <p className="mt-3 text-xs text-gray-500">
            We never charge for safety or for talking to your matches. Premium only adds convenience.
          </p>
        </section>

        {!isPremium && isPremium !== null && (
          <section className="space-y-3">
            {PLANS.map((p) => (
              <button key={p.id} onClick={() => setPlan(p.id)}
                className={`w-full rounded-2xl border-2 bg-white p-4 text-left shadow-sm ${
                  plan === p.id ? 'border-rose-600' : 'border-transparent'}`}>
                <div className="flex items-baseline justify-between">
                  <p className="font-semibold text-gray-800">{p.name}</p>
                  <p className="text-xl font-bold text-gray-900">
                    ₹{p.price}<span className="text-sm font-normal text-gray-500">{p.per}</span>
                  </p>
                </div>
                {p.note && <p className="text-sm text-green-600">{p.note}</p>}
              </button>
            ))}
            <p className="text-center text-xs text-gray-500">🎓 eLitmus test-takers get 30% off (launch offer)</p>
            <button onClick={() => setCheckout(true)}
              className="w-full rounded-full bg-rose-600 py-3 font-semibold text-white hover:bg-rose-700">
              Continue to payment
            </button>
          </section>
        )}

        <p className="text-center text-sm">
          <Link to="/likes" className="font-semibold text-rose-600">See who liked you →</Link>
        </p>
      </main>

      {/* Payment summary before opening Razorpay */}
      {checkout && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6">
            <p className="rounded-lg bg-amber-50 p-2 text-center text-xs font-semibold text-amber-800">
              TEST MODE: use Razorpay test payment details. No real money is charged.
            </p>
            <h2 className="text-lg font-semibold text-gray-800">Vibely Premium, {selected.name}</h2>
            <p className="text-3xl font-bold text-gray-900">₹{selected.price}</p>
            <p className="text-sm text-gray-500">
              Secure payment by Razorpay (UPI, cards, netbanking). Your payment is verified on our
              server before Premium is activated.
            </p>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button onClick={() => setCheckout(false)} disabled={paying}
                className="flex-1 rounded-full border py-2 text-gray-700">Cancel</button>
              <button onClick={pay} disabled={paying}
                className="flex-1 rounded-full bg-rose-600 py-2 font-semibold text-white disabled:opacity-50">
                {paying ? 'Processing...' : 'Pay with Razorpay'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}