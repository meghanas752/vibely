import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import AuthLayout from '../components/AuthLayout'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [stage, setStage] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function sendCode(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
    setLoading(false)
    if (error) return setError(error.message)
    setStage('reset')
  }

  async function resetPassword(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Use at least 8 characters for your new password.')
    setLoading(true)
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' })
    if (verifyError) { setLoading(false); return setError(verifyError.message) }
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (updateError) return setError(updateError.message)
    navigate('/picks')
  }

  return stage === 'email' ? (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we’ll send you a reset code.">
      <form onSubmit={sendCode} className="space-y-5">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="field"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? 'Sending…' : 'Send reset code'}</button>
        <p className="text-center"><Link to="/login" className="font-semibold text-rose-600">Back to log in</Link></p>
      </form>
    </AuthLayout>
  ) : (
    <AuthLayout title="Choose a new password" subtitle={`If ${email} has an account, a code is on its way. Check your spam folder too.`}>
      <form onSubmit={resetPassword} className="space-y-5">
        <div>
          <label htmlFor="code" className="label">Reset code</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" required
            className="field text-center text-2xl font-bold tracking-[0.4em]"
            value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="label">New password</label>
          <input id="password" type="password" required autoComplete="new-password" className="field"
            placeholder="At least 8 characters"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <button disabled={loading} className="btn-primary w-full">{loading ? 'Saving…' : 'Save new password'}</button>
      </form>
    </AuthLayout>
  )
}