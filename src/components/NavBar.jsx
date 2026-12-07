import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CalendarDays, Compass, Crown, Heart, LayoutDashboard, MessagesSquare } from 'lucide-react'

import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

function CountBadge({ value }) {
  if (!value) return null
  return (
    <span className="absolute -right-2 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-marigold-400 px-1 text-[10px] font-bold leading-none text-rose-900">
      {value > 9 ? '9+' : value}
    </span>
  )
}

function MeAvatar({ me, className }) {
  return (
    <span className={`flex items-center justify-center overflow-hidden rounded-full bg-rose-200 font-bold text-rose-700 ${className}`}>
      {me.photoUrl
        ? <img src={me.photoUrl} alt="" className="h-full w-full object-cover" />
        : (me.name?.[0] ?? '?').toUpperCase()}
    </span>
  )
}

export default function NavBar() {
  const { user } = useAuth()
  const location = useLocation()
  const [me, setMe] = useState({ name: '', photoUrl: null, isAdmin: false, isPremium: false ,loaded:false})
  const [counts, setCounts] = useState({ matches: 0, likes: 0 })

  // Who am I? (name, photo, admin, premium)
  useEffect(() => {
    async function loadMe() {
      const [{ data: p }, { data: photo }] = await Promise.all([
        supabase.from('profiles').select('full_name, is_admin, is_premium').eq('id', user.id).single(),
        supabase.from('photos').select('path').eq('user_id', user.id).order('position').limit(1).maybeSingle(),
      ])
      let photoUrl = null
      if (photo?.path) {
        const { data: signed } = await supabase.storage.from('photos').createSignedUrl(photo.path, 3600)
        photoUrl = signed?.signedUrl ?? null
      }
      setMe({ name: p?.full_name ?? '', photoUrl, isAdmin: !!p?.is_admin, isPremium: !!p?.is_premium,loaded: true })
    }
    loadMe()
  }, [user.id])

 
   // Badge counts, refreshed whenever the page changes (not needed for admins)
  useEffect(() => {
    if (!me.loaded || me.isAdmin) return
    async function loadCounts() {
      const [{ data: matches }, { data: likes }] = await Promise.all([
        supabase.rpc('get_my_matches'),
        supabase.rpc('count_likes_received'),
      ])
      const active = (matches ?? []).filter((m) => m.status === 'active')
      const unread = active.reduce((sum, m) => sum + m.unread_count, 0)
      const yourMove = active.filter((m) => m.message_count === 0 && m.first_move === 'me').length
      setCounts({ matches: unread + yourMove, likes: likes ?? 0 })
    }
    loadCounts()
  }, [location.pathname, me.loaded, me.isAdmin])

  // Leave room for the bottom tab bar on phones
  useEffect(() => {
    document.body.classList.add('has-tabbar')
    return () => document.body.classList.remove('has-tabbar')
  }, [])

      // Admins are moderators: they only get the dashboard. Daters get the app tabs.
  const tabs = !me.loaded ? [] : me.isAdmin
    ? [{ to: '/admin', label: 'Admin dashboard', icon: LayoutDashboard }]
    : [
        { to: '/picks', label: 'Picks', icon: Compass },
        { to: '/matches', label: 'Matches', icon: MessagesSquare, count: counts.matches },
        { to: '/likes', label: 'Likes', icon: Heart, count: counts.likes },
        { to: '/meetups', label: 'Meetups', icon: CalendarDays },
      ]
  const firstName = me.name.split(' ')[0]

  return (
    <>
    
      {/* Top header */}
      <header className="sticky top-0 z-20 border-b border-rose-100 bg-white/90 backdrop-blur">
        <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center px-4 py-2.5">
                    <Link to={me.isAdmin ? '/admin' : '/picks'} className="justify-self-start" aria-label="Vibely home">
            <Logo />
          </Link>

          {/* Tabs (laptops) */}
          <nav className="hidden items-center gap-1 rounded-full bg-rose-50 p-1 md:flex" aria-label="Main">
            {tabs.map(({ to, label, icon: Icon, count }) => (
              <NavLink key={to} to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
                    isActive ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25' : 'text-rose-800/70 hover:bg-white hover:text-rose-800'}`}>
                <span className="relative">
                  <Icon size={18} />
                  <CountBadge value={count} />
                </span>
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Me */}
          <NavLink to="/settings" aria-label="Your profile and settings"
            className={({ isActive }) =>
              `flex items-center gap-2 justify-self-end rounded-full p-1 hover:bg-rose-50 md:pr-3 ${isActive ? 'bg-rose-50' : ''}`}>
            {({ isActive }) => (
              <>
                <MeAvatar me={me} className={`h-9 w-9 text-sm ${isActive ? 'ring-2 ring-rose-600' : ''}`} />
                <span className="hidden text-sm font-semibold md:block">{firstName}</span>
                {me.isPremium && <Crown size={16} className="hidden text-marigold-500 md:block" aria-label="Premium" />}
              </>
            )}
          </NavLink>
        </div>
      </header>

      {/* Bottom tab bar (phones) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-rose-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Main">
        <div className="mx-auto flex max-w-lg">
          {tabs.map(({ to, label, icon: Icon, count }) => (
            <NavLink key={to} to={to}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
                  isActive ? 'text-rose-600' : 'text-rose-800/50'}`}>
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                    <CountBadge value={count} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
          <NavLink to="/settings"
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
                isActive ? 'text-rose-600' : 'text-rose-800/50'}`}>
            {({ isActive }) => (
              <>
                <MeAvatar me={me} className={`h-[22px] w-[22px] text-[10px] ${isActive ? 'ring-2 ring-rose-600' : ''}`} />
                You
              </>
            )}
          </NavLink>
        </div>
      </nav>
    </>
  )
}