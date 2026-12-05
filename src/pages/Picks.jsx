import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { INTENTS } from '../lib/constants'
import { getAge } from '../lib/utils'
import ReportModal from '../components/ReportModal'
import NavBar from '../components/NavBar'

const intentLabel = (value) => INTENTS.find((i) => i.value === value)?.label ?? ''

export default function Picks() {
  const { user } = useAuth()
  const [me, setMe] = useState(null)
  const [picks, setPicks] = useState([])
  const [index, setIndex] = useState(0)
  const [reasons, setReasons] = useState([])
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [matchWith, setMatchWith] = useState(null)
  const [error, setError] = useState('')
  const [reporting, setReporting] = useState(false)

  // 1. Load today's picks + their profile details
  const loadPicks = useCallback(async () => {
    setLoading(true)
    setError('')

    const { data: myProfile } = await supabase.from('profiles')
      .select('interests, verification_status').eq('id', user.id).single()
    setMe(myProfile)

    const { data: pickRows, error: rpcError } = await supabase.rpc('get_daily_picks')
    if (rpcError) { setError(rpcError.message); setLoading(false); return }
    if (!pickRows || pickRows.length === 0) { setPicks([]); setLoading(false); return }

    const ids = pickRows.map((p) => p.pick_user_id)

    // Fetch profiles, prompts and photos for all picks at the same time
    const [{ data: profiles }, { data: prompts }, { data: photos }] = await Promise.all([
      supabase.from('profiles')
        .select('id, full_name, dob, city, area, bio, intent, interests, verification_status')
        .in('id', ids),
      supabase.from('prompts').select('user_id, question, answer').in('user_id', ids),
      supabase.from('photos').select('user_id, path, position').in('user_id', ids).order('position'),
    ])

    const combined = pickRows
      .map((row) => {
        const profile = profiles?.find((p) => p.id === row.pick_user_id)
        const firstPhoto = photos?.find((ph) => ph.user_id === row.pick_user_id)
        return {
          ...profile,
          score: row.score,
          prompts: prompts?.filter((p) => p.user_id === row.pick_user_id) ?? [],
          previewUrl: firstPhoto
            ? supabase.storage.from('previews').getPublicUrl(firstPhoto.path).data.publicUrl
            : null,
        }
      })
      .filter((p) => p.id)

    setPicks(combined)
    setIndex(0)
    setLoading(false)
  }, [user.id])

  useEffect(() => { loadPicks() }, [loadPicks])

  const current = picks[index]
  const currentId = current?.id

  // 2. Load "Why you vibe" reasons for the profile on screen
  useEffect(() => {
    if (!currentId) return
    setReasons([])
    supabase.rpc('get_match_reasons', { other_id: currentId })
      .then(({ data }) => setReasons(data ?? []))
  }, [currentId])

  // 3. Like or Pass
  async function act(action) {
    if (!current || acting) return
    setActing(true)
    setError('')

    const { error } = await supabase.from('actions').upsert({
      from_user: user.id,
      to_user: current.id,
      action,
      created_at: new Date().toISOString(),
    })
    if (error) { setError(error.message); setActing(false); return }

    // Did that like create a match? (the database trigger decides)
    if (action === 'like') {
      const [a, b] = [user.id, current.id].sort()
      const { data: match } = await supabase.from('matches')
        .select('id').eq('user_a', a).eq('user_b', b).maybeSingle()
      if (match) setMatchWith(current)
    }

    setIndex((i) => i + 1)
    setActing(false)
  }

  const sharedInterests = current?.interests?.filter((i) => me?.interests?.includes(i)) ?? []

    return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-lg px-4 py-6">

        {me && me.verification_status === 'unverified' && (
          <div className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            ⏳ Your verification is under review. You can browse now, and you'll appear in
            other people's picks once you're verified.
          </div>
        )}
        {me && me.verification_status === 'rejected' && (
          <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            ❌ We couldn't verify your selfie. Please retake it with a clear face and a ✌️ pose.{' '}
            <Link to="/verify" className="font-semibold underline">Retake selfie →</Link>
          </div>
        )}

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="text-center text-gray-500">Finding people who match your vibe...</p>
        ) : !current ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow">
            <p className="text-4xl">🌙</p>
            <h2 className="mt-2 text-xl font-semibold text-gray-800">That's all for today</h2>
            <p className="mt-1 text-gray-600">
              New picks arrive every morning. Quality over quantity 💗
            </p>
            <Link to="/matches" className="mt-4 inline-block text-rose-600 font-semibold">
              Check your matches →
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-2 text-sm text-gray-500">Today's pick {index + 1} of {picks.length}</p>

            <div className="overflow-hidden rounded-2xl bg-white shadow">
              {/* Blurred preview photo */}
              <div className="relative h-72 overflow-hidden bg-rose-100">
                {current.previewUrl && (
                  <img src={current.previewUrl} alt=""
                    className="h-full w-full scale-110 object-cover blur-xl" />
                )}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="rounded-full bg-black/40 px-4 py-1 text-sm text-white">
                    🔒 Photos unlock after you both reply
                  </span>
                </div>
                <span className="absolute right-3 top-3 rounded-full bg-white px-3 py-1 text-sm font-bold text-rose-600">
                  {current.score}% vibe match
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800">
                    {current.full_name}, {getAge(current.dob)}{' '}
                    {current.verification_status === 'verified' && (
                      <span className="align-middle text-sm font-medium text-blue-600">✓ Verified</span>
                    )}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {[current.area, current.city].filter(Boolean).join(', ')} · {intentLabel(current.intent)}
                  </p>
                </div>

                {/* Why you vibe */}
                {(reasons.length > 0 || sharedInterests.length > 0) && (
                  <div className="rounded-xl bg-rose-50 p-3">
                    <p className="text-sm font-semibold text-rose-700">✨ Why you vibe</p>
                    <ul className="mt-1 space-y-1 text-sm text-gray-700">
                      {reasons.map((r) => (
                        <li key={r.question}>• {r.question} You both said <b>{r.shared_answer}</b></li>
                      ))}
                      {sharedInterests.length > 0 && (
                        <li>• You both like <b>{sharedInterests.join(', ')}</b></li>
                      )}
                    </ul>
                  </div>
                )}

                {current.bio && <p className="text-gray-700">{current.bio}</p>}

                {current.prompts.map((p) => (
                  <div key={p.question} className="rounded-xl border border-gray-100 p-3">
                    <p className="text-sm font-semibold text-gray-500">{p.question}</p>
                    <p className="mt-1 text-gray-800">{p.answer}</p>
                  </div>
                ))}

                <div className="flex flex-wrap gap-2">
                  {current.interests?.map((i) => (
                    <span key={i} className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">{i}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Like / Pass */}
            <div className="mt-4 flex gap-3">
              <button onClick={() => act('pass')} disabled={acting}
                className="flex-1 rounded-full border border-gray-300 bg-white py-3 font-semibold text-gray-700 disabled:opacity-50">
                ✕ Pass
              </button>
              <button onClick={() => act('like')} disabled={acting}
                className="flex-1 rounded-full bg-rose-600 py-3 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
                ♥ Like
              </button>
            </div>
                        <button onClick={() => setReporting(true)}
              className="mt-3 w-full text-center text-xs text-gray-400 hover:text-red-600">
              Report this profile
            </button>
            {reporting && (
              <ReportModal targetId={current.id} targetName={current.full_name}
                onClose={() => setReporting(false)}
                onDone={() => { setReporting(false); setIndex((i) => i + 1) }} />
            )}
          </>
        )}
      </main>

      {/* It's a match! popup */}
      {matchWith && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center">
            <p className="text-5xl">🎉</p>
            <h2 className="mt-2 text-2xl font-bold text-rose-600">It's a match!</h2>
            <p className="mt-1 text-gray-600">You and {matchWith.full_name} liked each other.</p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setMatchWith(null)}
                className="flex-1 rounded-full border py-2 text-gray-700">Keep browsing</button>
              <Link to="/matches"
                className="flex-1 rounded-full bg-rose-600 py-2 font-semibold text-white">Go to matches</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}