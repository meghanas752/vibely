import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

export default function AccountStatus() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [appeals, setAppeals] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    const { data: p } = await supabase.from('profiles')
      .select('account_status, status_reason').eq('id', user.id).single()
    setProfile(p)
    const { data: a } = await supabase.from('appeals')
      .select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setAppeals(a ?? [])
  }, [user.id])

  useEffect(() => { load() }, [load])

  async function submitAppeal(e) {
    e.preventDefault()
    setError('')
    if (message.trim().length < 10) return setError('Please write at least a few words (10+ characters).')
    setSending(true)
    const { error } = await supabase.from('appeals').insert({ user_id: user.id, message: message.trim() })
    setSending(false)
    if (error) return setError(error.message)
    setMessage('')
    load()
  }

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  if (!profile) return <p className="mt-10 text-center text-gray-500">Loading...</p>

  const hasPending = appeals.some((a) => a.status === 'pending')

  return (
    <div className="min-h-screen bg-rose-50 px-4 py-10">
      <div className="mx-auto max-w-md space-y-4 rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-rose-600">Vibely</h1>

        {profile.account_status === 'active' ? (
          <>
            <p className="text-gray-700">✅ Your account is active.</p>
            <Link to="/picks" className="font-semibold text-rose-600">Go to today's picks →</Link>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-gray-800">
              {profile.account_status === 'banned' ? '🚫 Your account has been suspended' : '⏸️ Your profile is under review'}
            </h2>
            <div className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
              <p className="font-semibold">Reason</p>
              <p>{profile.status_reason || 'Our safety team is reviewing your account.'}</p>
            </div>
            <p className="text-sm text-gray-600">
              While under review, your profile is hidden from others. If you think this is a mistake,
              tell us below. A real person will read it.
            </p>

            {hasPending ? (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                ⏳ Your appeal has been received and is being reviewed.
              </p>
            ) : (
              <form onSubmit={submitAppeal} className="space-y-2">
                <textarea rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)}
                  placeholder="Explain why you think this is a mistake..."
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-rose-500" />
                {error && <p className="text-sm text-red-600">{error}</p>}
                <button disabled={sending}
                  className="w-full rounded-full bg-rose-600 py-2 font-semibold text-white disabled:opacity-50">
                  {sending ? 'Sending...' : 'Submit appeal'}
                </button>
              </form>
            )}

            {appeals.filter((a) => a.status !== 'pending').map((a) => (
              <p key={a.id} className="text-xs text-gray-500">
                Earlier appeal ({new Date(a.created_at).toLocaleDateString()}): <b>{a.status}</b>
              </p>
            ))}
          </>
        )}

        <div className="flex justify-between pt-2 text-sm">
          <button onClick={load} className="text-rose-600">Check again</button>
          <button onClick={logout} className="text-gray-500">Log out</button>
        </div>
      </div>
    </div>
  )
}