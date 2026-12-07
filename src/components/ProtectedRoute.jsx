import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

// Pages an admin is allowed to open (everything else redirects to /admin)
const ADMIN_PAGES = ['/admin', '/settings']

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [info, setInfo] = useState(null) // { status, isAdmin }

  // Check account status (active / flagged / banned) and admin role on every page change
  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('account_status, is_admin').eq('id', user.id).single()
      .then(({ data }) => setInfo({
        status: data?.account_status ?? 'active',
        isAdmin: !!data?.is_admin,
      }))
  }, [user, location.pathname])

  if (loading || (user && !info)) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading...</div>
  }
  if (!user) return <Navigate to="/login" replace />

  // Flagged or banned users can only see the account status page
  if (info.status !== 'active' && location.pathname !== '/account-status') {
    return <Navigate to="/account-status" replace />
  }

  // Admins are moderators, not daters: keep them on the admin side
  if (info.isAdmin && !ADMIN_PAGES.includes(location.pathname)) {
    return <Navigate to="/admin" replace />
  }

  return children
}