import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import AuthLayout from '../components/AuthLayout'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/

export default function Signup() {
  const navigate = useNavigate()
  const location = useLocation()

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
    if (!EMAIL_PATTERN.test(email.trim())) return setError('Enter a valid email address, like name@gmail.com.')
    if (password.length < 8) return setError('Use at least 8 characters for your password.')
    if (!agreed) return setError('Confirm you’re 18 or older and accept the Terms to continue.')

    setLoading(true)
    const { error } = await supabase.auth.signUp({ email: email.trim(), password })
    setLoading(false)
    if (error) return setError(error.message)

    setStage('verify')
    setInfo(`We sent a code to ${email.trim()}. Check your inbox and spam folder.`)
  }

  async function handleVerify(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setLoading(false)
    if (error) return setError(error.message)
    navigate('/onboarding')
  }

  async function resendCode() {
    setError('')
    setInfo('')
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() })
    if (error) setError(error.message)
    else setInfo('A new code is on its way.')
  }

  if (stage === 'verify') {
    return (
      <AuthLayout title="Check your email" subtitle={info}>
        <form onSubmit={handleVerify} className="space-y-5">
          <div>
            <label htmlFor="code" className="label">Verification code</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" required
              className="field text-center text-2xl font-bold tracking-[0.4em]"
              value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button disabled={loading} className="btn-primary w-full">{loading ? 'Verifying…' : 'Verify email'}</button>
          <button type="button" onClick={resendCode} className="w-full text-center font-semibold text-rose-600">
            Send a new code
          </button>
        </form>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Create your profile" subtitle="It takes about 5 minutes. You’ll verify with a quick selfie at the end.">
      <form onSubmit={handleSignup} className="space-y-5">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="field"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" required autoComplete="new-password" className="field"
            placeholder="At least 8 characters"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        <label className="flex items-start gap-3 rounded-2xl bg-white p-4 text-sm text-rose-800">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-5 w-5 accent-rose-600" />
          <span>
            I’m 18 or older and I agree to the <Link to="/terms" className="font-semibold underline">Terms</Link> and{' '}
            <Link to="/privacy" className="font-semibold underline">Privacy Policy</Link>.
          </span>
        </label>

        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button disabled={loading} className="btn-primary w-full">{loading ? 'Creating your account…' : 'Create account'}</button>

        <p className="text-center text-rose-800/70">
          Already on Vibely? <Link to="/login" className="font-semibold text-rose-600">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}