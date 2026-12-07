import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { REPORT_REASONS } from '../lib/constants'
import { getAge } from '../lib/utils'
import NavBar from '../components/NavBar'
import AdminEvents from '../components/AdminEvents'

const reasonLabel = (v) => REPORT_REASONS.find((r) => r.value === v)?.label ?? v

export default function Admin() {
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(null)
  const [tab, setTab] = useState('verify')
  const [pending, setPending] = useState([])
  const [reports, setReports] = useState([])
  const [appeals, setAppeals] = useState([])
  const [people, setPeople] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('is_admin').eq('id', user.id).single()
      .then(({ data }) => setIsAdmin(!!data?.is_admin))
  }, [user.id])

  const loadAll = useCallback(async () => {
    setError('')

    // 1. Users waiting for selfie verification
    const { data: profs } = await supabase.from('profiles')
            .select('id, full_name, dob, city, selfie_path, selfie_pose, created_at')
      .eq('verification_status', 'unverified')
      .eq('onboarding_complete', true)
      .not('selfie_path', 'is', null)
      .order('created_at')

    const withImages = await Promise.all((profs ?? []).map(async (p) => {
      const { data: selfie } = await supabase.storage.from('selfies').createSignedUrl(p.selfie_path, 3600)
      const { data: rows } = await supabase.from('photos').select('path').eq('user_id', p.id).order('position')
      let photoUrls = []
      if (rows?.length) {
        const { data: signed } = await supabase.storage.from('photos').createSignedUrls(rows.map((r) => r.path), 3600)
        photoUrls = (signed ?? []).map((s) => s.signedUrl)
      }
      return { ...p, selfieUrl: selfie?.signedUrl, photoUrls }
    }))
    setPending(withImages)

    // 2. Reports and 3. Appeals
    const { data: reps } = await supabase.from('reports').select('*').order('created_at', { ascending: false })
    const { data: aps } = await supabase.from('appeals').select('*').order('created_at', { ascending: false })
    setReports(reps ?? [])
    setAppeals(aps ?? [])

    // Names + status for everyone mentioned in reports/appeals
    const ids = [...new Set([
      ...(reps ?? []).flatMap((r) => [r.reporter_id, r.reported_id]),
      ...(aps ?? []).map((a) => a.user_id),
    ])]
    if (ids.length > 0) {
      const { data: ps } = await supabase.from('profiles')
        .select('id, full_name, account_status, status_reason').in('id', ids)
      setPeople(Object.fromEntries((ps ?? []).map((p) => [p.id, p])))
    }
  }, [])

  useEffect(() => { if (isAdmin) loadAll() }, [isAdmin, loadAll])

  // Call any admin database function, then refresh
  async function run(fnName, args) {
    const { error } = await supabase.rpc(fnName, args)
    if (error) return setError(error.message)
    loadAll()
  }

  if (isAdmin === null) return <p className="mt-10 text-center text-gray-500">Loading...</p>
  if (!isAdmin) return (<><NavBar /><p className="mt-10 text-center text-gray-600">Admins only.</p></>)

  const pendingReports = reports.filter((r) => r.status === 'pending').length
  const pendingAppeals = appeals.filter((a) => a.status === 'pending').length
  const tabs = [
    { id: 'verify', label: `Verifications (${pending.length})` },
    { id: 'reports', label: `Reports (${pendingReports})` },
    { id: 'appeals', label: `Appeals (${pendingAppeals})` },
    { id: 'events', label: 'Events' },
  ]
  const nameOf = (id) => people[id]?.full_name ?? 'Unknown'

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="text-2xl font-bold text-gray-800">Admin dashboard</h1>

        <div className="mt-4 flex gap-2">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-1 text-sm font-medium ${
                tab === t.id ? 'bg-gray-800 text-white' : 'bg-white text-gray-700 shadow-sm'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {/* VERIFICATIONS */}
        {tab === 'verify' && (
          <div className="mt-4 space-y-4">
            {pending.length === 0 && <p className="text-gray-500">No one waiting for verification 🎉</p>}
            {pending.map((p) => (
              <div key={p.id} className="rounded-xl bg-white p-4 shadow-sm">
                <p className="font-semibold text-gray-800">{p.full_name}, {getAge(p.dob)} · {p.city}</p>
                                <p className="text-xs text-gray-500">Check: same person in selfie and photos, doing the requested pose</p>
                <p className="mt-2 inline-block rounded-lg bg-amber-100 px-3 py-1.5 text-sm text-gray-800">
                  <span className="font-semibold">Requested pose:</span>{' '}
                  {p.selfie_pose ?? 'None (selfie taken before poses were added)'}
                </p>
                <div className="mt-3 flex gap-3 overflow-x-auto">
                  <div className="flex-shrink-0">
                    <p className="mb-1 text-xs font-semibold text-rose-600">SELFIE</p>
                    {p.selfieUrl && <img src={p.selfieUrl} alt="" className="h-40 w-40 rounded-lg object-cover ring-2 ring-rose-500" />}
                  </div>
                  {p.photoUrls.map((url) => (
                    <div key={url} className="flex-shrink-0">
                      <p className="mb-1 text-xs text-gray-400">PHOTO</p>
                      <img src={url} alt="" className="h-40 w-40 rounded-lg object-cover" />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => run('admin_set_verification', { target_id: p.id, new_status: 'verified' })}
                    className="rounded-full bg-green-600 px-4 py-1 text-sm font-semibold text-white">✓ Approve</button>
                  <button onClick={() => run('admin_set_verification', { target_id: p.id, new_status: 'rejected' })}
                    className="rounded-full bg-red-600 px-4 py-1 text-sm font-semibold text-white">✕ Reject</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* REPORTS */}
        {tab === 'reports' && (
          <div className="mt-4 space-y-3">
            {reports.length === 0 && <p className="text-gray-500">No reports yet.</p>}
            {reports.map((r) => (
              <div key={r.id} className={`rounded-xl bg-white p-4 shadow-sm ${r.status !== 'pending' ? 'opacity-60' : ''}`}>
                <p className="text-sm text-gray-500">{new Date(r.created_at).toLocaleString()} · <b>{r.status}</b></p>
                <p className="mt-1 text-gray-800">
                  <b>{nameOf(r.reporter_id)}</b> reported <b>{nameOf(r.reported_id)}</b>
                  <span className="ml-2 text-xs text-gray-500">(account: {people[r.reported_id]?.account_status})</span>
                </p>
                <p className="text-sm font-medium text-red-600">{reasonLabel(r.reason)}</p>
                {r.details && <p className="mt-1 text-sm text-gray-700">"{r.details}"</p>}
                {r.status === 'pending' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => run('admin_resolve_report', { report_id: r.id, new_status: 'dismissed' })}
                      className="rounded-full border px-3 py-1 text-sm">Dismiss</button>
                    <button onClick={() => run('admin_set_account_status', {
                        target_id: r.reported_id, new_status: 'flagged',
                        reason: `Your profile is under review after a report: ${reasonLabel(r.reason)}.` })}
                      className="rounded-full bg-amber-500 px-3 py-1 text-sm text-white">Flag (hide)</button>
                    <button onClick={() => run('admin_set_account_status', {
                        target_id: r.reported_id, new_status: 'banned',
                        reason: `Your account was suspended for violating our community guidelines (${reasonLabel(r.reason)}).` })}
                      className="rounded-full bg-red-600 px-3 py-1 text-sm text-white">Ban</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* APPEALS */}
        {tab === 'appeals' && (
          <div className="mt-4 space-y-3">
            {appeals.length === 0 && <p className="text-gray-500">No appeals yet.</p>}
            {appeals.map((a) => (
              <div key={a.id} className={`rounded-xl bg-white p-4 shadow-sm ${a.status !== 'pending' ? 'opacity-60' : ''}`}>
                <p className="text-sm text-gray-500">{new Date(a.created_at).toLocaleString()} · <b>{a.status}</b></p>
                <p className="mt-1 font-semibold text-gray-800">
                  {nameOf(a.user_id)} <span className="text-xs font-normal text-gray-500">(account: {people[a.user_id]?.account_status})</span>
                </p>
                <p className="text-xs text-gray-500">Original reason: {people[a.user_id]?.status_reason}</p>
                <p className="mt-2 text-sm text-gray-700">"{a.message}"</p>
                {a.status === 'pending' && (
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => run('admin_resolve_appeal', { appeal_id: a.id, approve: true })}
                      className="rounded-full bg-green-600 px-3 py-1 text-sm text-white">Restore account</button>
                    <button onClick={() => run('admin_resolve_appeal', { appeal_id: a.id, approve: false })}
                      className="rounded-full border px-3 py-1 text-sm">Reject appeal</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
                {/* EVENTS */}
        {tab === 'events' && <AdminEvents />}
      </main>
    </div>
  )
}