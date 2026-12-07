import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import AuthLayout from '../components/AuthLayout'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })

    if (error) {
      setLoading(false)
      if (error.message.toLowerCase().includes('not confirmed')) {
        await supabase.auth.resend({ type: 'signup', email: email.trim() })
        return navigate('/signup', { state: { email: email.trim(), verify: true } })
      }
      return setError(error.message)
    }

    const { data: profile } = await supabase.from('profiles')
      .select('onboarding_complete, is_admin').eq('id', data.user.id).single()

    setLoading(false)
    if (profile?.is_admin) return navigate('/admin')
    navigate(profile?.onboarding_complete ? '/picks' : '/onboarding')
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to see today’s picks.">
      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="field"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="label">Password</label>
            <Link to="/forgot-password" className="text-sm font-semibold text-rose-600">Forgot password?</Link>
          </div>
          <input id="password" type="password" required autoComplete="current-password" className="field"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button disabled={loading} className="btn-primary w-full">{loading ? 'Logging in…' : 'Log in'}</button>

        <p className="text-center text-rose-800/70">
          New to Vibely? <Link to="/signup" className="font-semibold text-rose-600">Create your profile</Link>
        </p>
      </form>
    </AuthLayout>
  )
}