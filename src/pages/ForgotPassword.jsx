import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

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
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    setLoading(true)
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(), token: code.trim(), type: 'recovery',
    })
    if (verifyError) { setLoading(false); return setError(verifyError.message) }

    const { error: updateError } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (updateError) return setError(updateError.message)
    navigate('/picks')
  }

  const input = 'w-full rounded-lg border px-4 py-2 focus:outline-rose-500'
  const button = 'w-full rounded-full bg-rose-600 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-50'

  return (
    <div className="min-h-screen flex items-center justify-center bg-rose-50 px-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow">
        <h1 className="text-center text-3xl font-bold text-rose-600">Vibely</h1>

        {stage === 'email' ? (
          <form onSubmit={sendCode} className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Forgot your password?</h2>
            <p className="text-sm text-gray-600">Enter your email and we'll send you a reset code.</p>
            <input type="email" required placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} className={input} />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={loading} className={button}>{loading ? 'Sending...' : 'Send code'}</button>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-800">Set a new password</h2>
            <p className="text-sm text-gray-600">
              If an account exists for {email}, we've sent a code. Check your inbox and spam folder.
            </p>
            <input inputMode="numeric" required placeholder="Reset code" value={code}
              onChange={(e) => setCode(e.target.value)} className={`${input} text-center tracking-widest`} />
            <input type="password" required placeholder="New password (min 8 characters)" value={password}
              onChange={(e) => setPassword(e.target.value)} className={input} />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={loading} className={button}>{loading ? 'Saving...' : 'Reset password'}</button>
          </form>
        )}

        <p className="text-center text-sm">
          <Link to="/login" className="text-rose-600">Back to log in</Link>
        </p>
      </div>
    </div>
  )
}