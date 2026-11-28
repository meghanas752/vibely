import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

export default function Picks() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [testResult, setTestResult] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('*').eq('id', user.id).single()
      .then(({ data }) => setProfile(data))
  }, [user.id])

  // SECURITY TEST: try to make ourselves premium for free (should be blocked)
  async function tryCheating() {
    const { error } = await supabase.from('profiles').update({ is_premium: true }).eq('id', user.id)
    setTestResult(error
      ? `Blocked ✅ (${error.message})`
      : 'NOT blocked ❌ (check the step 2 security part)')
  }

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-rose-50 px-4 text-center">
      <h1 className="text-2xl font-bold text-rose-600">Daily Picks coming in Step 5</h1>
      <p className="text-gray-700">Logged in as: <b>{user.email}</b></p>
      <p className="text-sm text-gray-500">
        Profile row created by trigger: {profile ? '✅ yes' : '...checking'}
      </p>

      <button onClick={tryCheating} className="rounded-full border border-rose-600 px-6 py-2 text-rose-600">
        Security test: try to become premium for free
      </button>
      {testResult && <p className="text-sm">{testResult}</p>}

      <button onClick={logout} className="rounded-full bg-gray-800 px-6 py-2 text-white">Log out</button>
    </div>
  )
}