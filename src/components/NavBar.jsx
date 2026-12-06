import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

const linkClass = ({ isActive }) =>
  `rounded-full px-3 py-1 text-sm font-medium ${
    isActive ? 'bg-rose-600 text-white' : 'text-gray-600 hover:bg-rose-100'
  }`

export default function NavBar() {
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('is_admin').eq('id', user.id).single()
      .then(({ data }) => setIsAdmin(!!data?.is_admin))
  }, [user.id])

  return (
    <header className="sticky top-0 z-10 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
        <span className="text-xl font-bold text-rose-600">Vibely</span>
        <nav className="flex items-center gap-1">
          <NavLink to="/picks" className={linkClass}>Picks</NavLink>
          <NavLink to="/matches" className={linkClass}>Matches</NavLink>
          <NavLink to="/likes" className={linkClass}>Likes</NavLink>
          {isAdmin && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
          <NavLink to="/settings" className={linkClass} title="Settings">⚙️</NavLink>
        </nav>
      </div>
    </header>
  )
}