import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export default function Onboarding() {
  const navigate = useNavigate()

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-rose-50">
      <p className="text-gray-700">Onboarding coming in Step 4 ✨</p>
      <button onClick={() => navigate('/picks')} className="text-rose-600 underline">
        Go to Picks (for testing)
      </button>
      <button onClick={logout} className="rounded-full bg-gray-800 px-6 py-2 text-white">Log out</button>
    </div>
  )
}