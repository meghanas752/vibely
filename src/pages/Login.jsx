import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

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

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setLoading(false)
      // Email not verified yet -> send them to the verify screen
      if (error.message.toLowerCase().includes('not confirmed')) {
        await supabase.auth.resend({ type: 'signup', email })
        return navigate('/signup', { state: { email, verify: true } })
      }
      return setError(error.message)
    }

    // Logged in: new users go to onboarding, others go to daily picks
    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_complete')
      .eq('id', data.user.id)
      .single()

    setLoading(false)
    navigate(profile?.onboarding_complete ? '/picks' : '/onboarding')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-rose-50 px-4">
      <form onSubmit={handleLogin} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow space-y-4">
        <h1 className="text-3xl font-bold text-rose-600 text-center">Vibely</h1>
        <h2 className="text-lg font-semibold text-gray-800">Welcome back</h2>

        <input
          type="email" required placeholder="Email"
          value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border px-4 py-2 focus:outline-rose-500"
        />
        <input
          type="password" required placeholder="Password"
          value={password} onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border px-4 py-2 focus:outline-rose-500"
        />
                <p className="text-right text-sm">
          <Link to="/forgot-password" className="text-rose-600">Forgot password?</Link>
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}

        <button disabled={loading}
          className="w-full rounded-full bg-rose-600 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
          {loading ? 'Logging in...' : 'Log in'}
        </button>

        <p className="text-center text-sm text-gray-600">
          New here? <Link to="/signup" className="text-rose-600 font-semibold">Create an account</Link>
        </p>
      </form>
    </div>
  )
}