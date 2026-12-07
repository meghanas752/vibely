import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, FileText, LogOut, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import NavBar from './NavBar'

function Row({ to, icon: Icon, title, subtitle }) {
  return (
    <Link to={to} className="flex items-center gap-4 px-5 py-4 hover:bg-rose-50">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
        <Icon size={20} />
      </span>
      <span className="flex-1">
        <span className="block font-semibold text-rose-900">{title}</span>
        {subtitle && <span className="block text-sm text-rose-800/60">{subtitle}</span>}
      </span>
      <ChevronRight size={18} className="text-rose-800/40" />
    </Link>
  )
}

export default function AdminAccount({ name }) {
  const { user } = useAuth()
  const navigate = useNavigate()

  async function logOut() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <section className="card p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white">
              <ShieldCheck size={30} />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-rose-900">{name || 'Vibely Admin'}</h1>
              <p className="text-sm text-rose-800/60">{user?.email}</p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-marigold-300/40 px-3 py-1 text-xs font-semibold text-rose-900">
                Moderator account
              </span>
            </div>
          </div>
          <p className="mt-4 text-sm text-rose-800/70">
            This account reviews verifications, reports and appeals. It isn’t shown to daters and can’t match or chat.
          </p>
        </section>

        <section className="card overflow-hidden divide-y divide-rose-100">
          
          <Row to="/privacy" icon={FileText} title="Privacy policy" />
          <Row to="/terms" icon={FileText} title="Terms of use" />
        </section>

        <button type="button" onClick={logOut} className="btn-secondary w-full justify-center">
          <LogOut size={18} /> Log out
        </button>
      </main>
    </div>
  )
}