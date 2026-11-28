import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export default function Signup() {
  const navigate = useNavigate()
  const location = useLocation()

  // If we came from Login with an unverified email, start on the "verify" stage
  const [stage, setStage] = useState(location.state?.verify ? 'verify' : 'form')
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState(location.state?.verify ? 'Please verify your email to continue.' : '')
  const [loading, setLoading] = useState(false)

  async function handleSignup(e) {
        e.preventDefault()
    setError('')

    const emailPattern = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/
    if (!emailPattern.test(email.trim())) {
      return setError('Please enter a valid email address, e.g. name@gmail.com')
    }

    if (password.length < 8) return setError('Password must be at least 8 characters.')
  
    if (!agreed) return setError('Please confirm you are 18+ and accept the Terms & Privacy Policy.')

    setLoading(true)
        const { error } = await supabase.auth.signUp({ email: email.trim(), password })
    setLoading(false)

    if (error) return setError(error.message)
    setStage('verify')
    setInfo(`We sent a verification code to ${email}. Check your inbox (and spam folder).`)
  }

  async function handleVerify(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' })
    setLoading(false)

    if (error) return setError(error.message)
    navigate('/onboarding')
  }

  async function resendCode() {
    setError('')
    setInfo('')
    const { error } = await supabase.auth.resend({ type: 'signup', email })
    if (error) setError(error.message)
    else setInfo('A new code has been sent.')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-rose-50 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow">
        <h1 className="text-3xl font-bold text-rose-600 text-center">Vibely</h1>

        {stage === 'form' ? (
          <form onSubmit={handleSignup} className="mt-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Create your account</h2>

            <input
              type="email" required placeholder="Email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border px-4 py-2 focus:outline-rose-500"
            />
            <input
              type="password" required placeholder="Password (min 8 characters)"
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border px-4 py-2 focus:outline-rose-500"
            />

            <label className="flex items-start gap-2 text-sm text-gray-600">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1" />
              I confirm I am 18 or older and agree to the Terms & Privacy Policy.
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button disabled={loading}
              className="w-full rounded-full bg-rose-600 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
              {loading ? 'Creating account...' : 'Sign up'}
            </button>

            <p className="text-center text-sm text-gray-600">
              Already have an account? <Link to="/login" className="text-rose-600 font-semibold">Log in</Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="mt-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Verify your email</h2>
            {info && <p className="text-sm text-gray-600">{info}</p>}

            <input
              inputMode="numeric" required placeholder="Enter code"
              value={code} onChange={(e) => setCode(e.target.value)}
              className="w-full rounded-lg border px-4 py-2 text-center text-xl tracking-widest focus:outline-rose-500"
            />

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button disabled={loading}
              className="w-full rounded-full bg-rose-600 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
              {loading ? 'Verifying...' : 'Verify'}
            </button>

            <button type="button" onClick={resendCode} className="w-full text-sm text-rose-600">
              Resend code
            </button>
          </form>
        )}
      </div>
    </div>
  )
}