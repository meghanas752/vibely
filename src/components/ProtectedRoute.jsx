import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [status, setStatus] = useState(null)

  // Check the account status (active / flagged / banned) on every page change
  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('account_status').eq('id', user.id).single()
      .then(({ data }) => setStatus(data?.account_status ?? 'active'))
  }, [user, location.pathname])

  if (loading || (user && !status)) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading...</div>
  }
  if (!user) return <Navigate to="/login" replace />

  // Flagged or banned users can only see the account status page
  if (status !== 'active' && location.pathname !== '/account-status') {
    return <Navigate to="/account-status" replace />
  }

  return children
}