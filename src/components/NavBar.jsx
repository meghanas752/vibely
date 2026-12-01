import { NavLink, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

const linkClass = ({ isActive }) =>
  `rounded-full px-4 py-1 text-sm font-medium ${
    isActive ? 'bg-rose-600 text-white' : 'text-gray-600 hover:bg-rose-100'
  }`

export default function NavBar() {
  const navigate = useNavigate()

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
          <button onClick={logout} className="ml-2 text-sm text-gray-500">Log out</button>
        </nav>
      </div>
    </header>
  )
}