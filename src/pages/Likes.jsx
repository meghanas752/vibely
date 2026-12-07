import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Crown, Heart, HeartHandshake, Lock, MapPin, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { INTENTS } from '../lib/constants'
import { getAge } from '../lib/utils'
import NavBar from '../components/NavBar'

const intentLabel = (value) => INTENTS.find((i) => i.value === value)?.label ?? ''

// Decorative gradients for the locked "mystery" cards (no real data)
const MYSTERY = [
  'radial-gradient(circle at 30% 30%, #f6b73c 0, transparent 50%), radial-gradient(circle at 70% 70%, #7e48b8 0, transparent 55%), #dcc9ef',
  'radial-gradient(circle at 60% 25%, #9f6fd0 0, transparent 50%), radial-gradient(circle at 30% 75%, #f9cf7a 0, transparent 55%), #eee4f7',
  'radial-gradient(circle at 40% 60%, #5b2a86 0, transparent 50%), radial-gradient(circle at 75% 30%, #f6b73c 0, transparent 50%), #c3a3e3',
]

export default function Likes() {
  const { user } = useAuth()
  const [count, setCount] = useState(0)
  const [isPremium, setIsPremium] = useState(false)
  const [people, setPeople] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [matchWith, setMatchWith] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data: c }, { data: me }] = await Promise.all([
      supabase.rpc('count_likes_received'),
      supabase.from('profiles').select('is_premium').eq('id', user.id).single(),
    ])
    setCount(c ?? 0)
    setIsPremium(!!me?.is_premium)

    if (me?.is_premium) {
      const { data: rows, error } = await supabase.rpc('get_likes_received')
      if (error) { setError(error.message); setLoading(false); return }
      const ids = (rows ?? []).map((r) => r.user_id)
      if (ids.length > 0) {
        const [{ data: profiles }, { data: photos }] = await Promise.all([
          supabase.from('profiles')
            .select('id, full_name, dob, area, city, intent, verification_status').in('id', ids),
          supabase.from('photos').select('user_id, path, position').in('user_id', ids).order('position'),
        ])
        setPeople(rows.map((r) => {
          const p = profiles?.find((x) => x.id === r.user_id)
          const photo = photos?.find((x) => x.user_id === r.user_id)
          return {
            ...p,
            score: r.score,
            previewUrl: photo ? supabase.storage.from('previews').getPublicUrl(photo.path).data.publicUrl : null,
          }
        }).filter((p) => p.id))
      } else {
        setPeople([])
      }
    }
    setLoading(false)
  }, [user.id])

  useEffect(() => { load() }, [load])

  async function respond(person, action) {
    setError('')
    setBusyId(person.id)
    const { error } = await supabase.from('actions').upsert({
      from_user: user.id, to_user: person.id, action, created_at: new Date().toISOString(),
    })
    setBusyId(null)
    if (error) return setError(error.message)
    setPeople((prev) => prev.filter((p) => p.id !== person.id))
    setCount((c) => Math.max(0, c - 1))
    if (action === 'like') setMatchWith(person)   // they already liked you, so it's always a match
  }

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-lg px-4 pb-10 pt-6 md:max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight">Liked you</h1>
            <p className="mt-1 text-rose-800/70">
              {loading ? 'Checking who likes you…'
                : count === 0 ? 'No new likes right now'
                : `${count} ${count === 1 ? 'person likes' : 'people like'} you`}
            </p>
          </div>
          {isPremium && (
            <span className="flex items-center gap-1 rounded-full bg-marigold-300 px-3 py-1.5 text-sm font-semibold text-rose-900">
              <Crown size={16} /> Premium
            </span>
          )}
        </div>

        {error && <p className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        {loading ? (
          <div className="mt-6 grid grid-cols-2 gap-4 motion-safe:animate-pulse md:grid-cols-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-72 rounded-[1.5rem] bg-white" />)}
          </div>

        ) : count === 0 && people.length === 0 ? (
          /* Nobody yet */
          <div className="card mt-6 p-10 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <HeartHandshake size={26} />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight">No new likes yet</h2>
            <p className="mt-2 text-rose-800/70">
              Complete your prompts and keep an eye on today’s picks. Likes often follow a good profile.
            </p>
            <Link to="/picks" className="btn-primary mt-6">Open today’s picks</Link>
          </div>

        ) : !isPremium ? (
          /* Free: locked mystery cards + upgrade */
          <>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
              {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
                <div key={i} className="relative h-64 overflow-hidden rounded-[1.5rem] shadow-lg shadow-rose-900/10">
                  <div className="absolute inset-0 scale-110 blur-xl" style={{ background: MYSTERY[i % MYSTERY.length] }} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-rose-900">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/80">
                      <Lock size={22} />
                    </span>
                    <span className="text-sm font-semibold">Someone likes you</span>
                  </div>
                </div>
              ))}
            </div>

            <section className="mt-6 rounded-[1.75rem] bg-rose-600 p-6 text-white md:p-8">
              <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">See who they are and match instantly</h2>
              <p className="mt-2 max-w-lg text-white/80">
                Premium shows everyone who already liked you. Like them back and it’s an instant match.
                Free users may still meet them in daily picks.
              </p>
              <Link to="/premium" className="mt-5 inline-flex items-center gap-2 rounded-full bg-marigold-400 px-6 py-3 font-bold text-rose-900 hover:bg-marigold-300">
                <Crown size={18} /> Unlock with Premium
              </Link>
            </section>
          </>

        ) : people.length === 0 ? (
          <p className="card mt-6 p-8 text-center text-rose-800/70">You’ve answered everyone who liked you. New likes will appear here.</p>

        ) : (
          /* Premium: real people */
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            {people.map((p) => (
              <article key={p.id} className="overflow-hidden rounded-[1.5rem] bg-white shadow-lg shadow-rose-900/5">
                <div className="relative h-56 overflow-hidden bg-rose-200">
                  {p.previewUrl && <img src={p.previewUrl} alt="" className="h-full w-full scale-110 object-cover blur-xl" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-rose-900/85 via-transparent to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-marigold-400 px-2.5 py-0.5 text-sm font-bold text-rose-900">
                    {p.score}% vibe
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                    <p className="flex items-center gap-1 text-xl font-extrabold tracking-tight">
                      {p.full_name}, {getAge(p.dob)}
                      {p.verification_status === 'verified' && <BadgeCheck size={18} className="text-marigold-300" aria-label="Verified" />}
                    </p>
                    {(p.area || p.city) && (
                      <p className="flex items-center gap-1 truncate text-xs text-white/80">
                        <MapPin size={12} /> {[p.area, p.city].filter(Boolean).join(', ')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="p-3">
                  {p.intent && <p className="truncate text-sm font-semibold text-rose-700">{intentLabel(p.intent)}</p>}
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => respond(p, 'pass')} disabled={busyId === p.id} aria-label={`Pass on ${p.full_name}`}
                      className="flex h-11 flex-1 items-center justify-center rounded-full border-2 border-rose-200 text-rose-800 hover:border-rose-300 disabled:opacity-50">
                      <X size={20} />
                    </button>
                    <button onClick={() => respond(p, 'like')} disabled={busyId === p.id} aria-label={`Like ${p.full_name} back`}
                      className="flex h-11 flex-1 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50">
                      <Heart size={20} fill="currentColor" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* It's a match */}
      {matchWith && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-rose-900/60 px-4">
          <div className="w-full max-w-sm rounded-[1.75rem] bg-white p-8 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-marigold-400 text-rose-900">
              <Heart size={30} fill="currentColor" />
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight">It’s a match</h2>
            <p className="mt-2 text-rose-800/70">You and {matchWith.full_name} liked each other.</p>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setMatchWith(null)} className="btn-secondary flex-1">Keep going</button>
              <Link to="/matches" className="btn-primary flex-1">Say hi</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}