import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

const linkClass = ({ isActive }) =>
  `rounded-full px-3 py-1 text-sm font-medium ${
    isActive ? 'bg-rose-600 text-white' : 'text-gray-600 hover:bg-rose-100'
  }`

export default function NavBar() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('is_admin').eq('id', user.id).single()
      .then(({ data }) => setIsAdmin(!!data?.is_admin))
  }, [user.id])

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-10 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
        <span className="text-xl font-bold text-rose-600">Vibely</span>
        <nav className="flex items-center gap-1">
          <NavLink to="/picks" className={linkClass}>Picks</NavLink>
          <NavLink to="/matches" className={linkClass}>Matches</NavLink>
          {isAdmin && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
          <button onClick={logout} className="ml-1 text-sm text-gray-500">Log out</button>
        </nav>
      </div>
    </header>
  )
}