import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import NavBar from '../components/NavBar'

export default function Settings() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('full_name, is_premium, verification_status').eq('id', user.id).single()
      .then(({ data }) => setProfile(data))
  }, [user.id])

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  async function deleteAccount() {
    setDeleting(true)
    setError('')
    try {
      // 1. Remove all my files from storage
      for (const bucket of ['photos', 'previews', 'selfies']) {
        const { data: files } = await supabase.storage.from(bucket).list(user.id)
        if (files && files.length > 0) {
          await supabase.storage.from(bucket).remove(files.map((f) => `${user.id}/${f.name}`))
        }
      }
      // 2. Delete the account; every table row cascades away
      const { error } = await supabase.rpc('delete_my_account')
      if (error) throw error
      await supabase.auth.signOut()
      navigate('/')
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  const statusLabel = {
    verified: '✓ Verified',
    unverified: '⏳ Verification under review',
    rejected: '❌ Verification rejected',
  }

  return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-6">
        <h1 className="text-xl font-bold text-gray-800">Settings</h1>

        <section className="space-y-1 rounded-2xl bg-white p-5 shadow">
          <p className="font-semibold text-gray-800">{profile?.full_name}</p>
          <p className="text-sm text-gray-500">{user.email}</p>
          <p className="text-sm text-gray-600">{profile && statusLabel[profile.verification_status]}</p>
          <p className="text-sm text-gray-600">{profile?.is_premium ? '⭐ Premium member' : 'Free plan'}</p>
        </section>

        <section className="divide-y rounded-2xl bg-white shadow">
          <Link to="/onboarding" className="block px-5 py-3 text-gray-700 hover:bg-rose-50">✏️ Edit profile</Link>
          <Link to="/premium" className="block px-5 py-3 text-gray-700 hover:bg-rose-50">⭐ Vibely Premium</Link>
          <Link to="/privacy" className="block px-5 py-3 text-gray-700 hover:bg-rose-50">🔒 Privacy Policy</Link>
          <Link to="/terms" className="block px-5 py-3 text-gray-700 hover:bg-rose-50">📄 Terms & Community Guidelines</Link>
          <button onClick={logout} className="block w-full px-5 py-3 text-left text-gray-700 hover:bg-rose-50">🚪 Log out</button>
        </section>

        <section className="space-y-2 rounded-2xl border border-red-200 bg-white p-5 shadow">
          <h2 className="font-semibold text-red-700">Delete account</h2>
          <p className="text-sm text-gray-600">
            This permanently deletes your profile, photos, selfie, answers, matches and messages.
            It can't be undone.
          </p>
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type DELETE to confirm'
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-red-500" />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button onClick={deleteAccount} disabled={confirmText !== 'DELETE' || deleting}
            className="w-full rounded-full bg-red-600 py-2 font-semibold text-white disabled:opacity-40">
            {deleting ? 'Deleting...' : 'Delete my account permanently'}
          </button>
        </section>
      </main>
    </div>
  )
}