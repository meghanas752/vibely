import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Check, Flag, Heart, Lock, MapPin, Moon, Sparkles, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { INTENTS } from '../lib/constants'
import { getAge } from '../lib/utils'
import NavBar from '../components/NavBar'
import ReportModal from '../components/ReportModal'

const intentLabel = (value) => INTENTS.find((i) => i.value === value)?.label ?? ''
const BATCH = 20          // how many profiles to load at a time
const FREE_LIKES = 10     // must match public.free_daily_likes() in the database

// Circular marigold gauge for the compatibility score
function VibeRing({ score }) {
  const r = 26
  const circumference = 2 * Math.PI * r
  return (
    <div className="relative h-16 w-16" role="img" aria-label={`${score}% vibe match`}>
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="rgba(43,24,56,0.6)" stroke="rgba(255,255,255,0.25)" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-marigold-400)" strokeWidth="6"
          strokeLinecap="round" strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-white">
        <span className="text-lg font-extrabold">{score}%</span>
        <span className="text-[10px] font-semibold">vibe</span>
      </div>
    </div>
  )
}

// Time until likes reset (midnight UTC = 5:30 AM in India)
function useResetCountdown() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  const next = new Date(now)
  next.setUTCHours(24, 0, 0, 0)
  const mins = Math.max(0, Math.round((next.getTime() - now) / 60000))
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function PickSkeleton() {
  return (
    <div className="grid gap-8 motion-safe:animate-pulse lg:grid-cols-2">
      <div className="h-96 rounded-[1.75rem] bg-white" />
      <div className="space-y-4">
        <div className="h-32 rounded-[1.75rem] bg-white" />
        <div className="h-24 rounded-[1.75rem] bg-white" />
        <div className="h-24 rounded-[1.75rem] bg-white" />
      </div>
    </div>
  )
}

export default function Picks() {
  const { user } = useAuth()
  const countdown = useResetCountdown()
  const [me, setMe] = useState(null)
  const [picks, setPicks] = useState([])
  const [index, setIndex] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [likesLeft, setLikesLeft] = useState(undefined) // undefined = loading, null = unlimited
  const [reasons, setReasons] = useState([])
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [matchWith, setMatchWith] = useState(null)
  const [reporting, setReporting] = useState(false)
  const [error, setError] = useState('')

  const loadPicks = useCallback(async () => {
    setLoading(true)
    setError('')

    const [{ data: myProfile }, { data: left }] = await Promise.all([
      supabase.from('profiles').select('full_name, interests, verification_status').eq('id', user.id).single(),
      supabase.rpc('get_likes_left'),
    ])
    setMe(myProfile)
    setLikesLeft(left) // a number for free users, null for Premium

    const { data: pickRows, error: rpcError } = await supabase.rpc('get_feed', { p_limit: BATCH })
    if (rpcError) { setError(rpcError.message); setLoading(false); return }
    if (!pickRows || pickRows.length === 0) { setPicks([]); setHasMore(false); setLoading(false); return }

    const ids = pickRows.map((p) => p.pick_user_id)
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
    setHasMore(pickRows.length === BATCH)
    setLoading(false)
  }, [user.id])

  useEffect(() => { loadPicks() }, [loadPicks])

  const current = picks[index]
  const currentId = current?.id

  // Reached the end of this batch? Load the next one (people already seen are skipped by the server)
  useEffect(() => {
    if (!loading && !current && hasMore) loadPicks()
  }, [loading, current, hasMore, loadPicks])

  useEffect(() => {
    if (!currentId) return
    setReasons([])
    supabase.rpc('get_match_reasons', { other_id: currentId })
      .then(({ data }) => setReasons(data ?? []))
  }, [currentId])

  async function act(action) {
    if (!current || acting) return
    if (action === 'like' && likesLeft === 0) return
    setActing(true)
    setError('')

    const { error } = await supabase.from('actions').upsert({
      from_user: user.id, to_user: current.id, action,
    })
    if (error) {
      setError(error.message)
      if (action === 'like' && error.message.includes('likes for today')) setLikesLeft(0)
      setActing(false)
      return
    }

    if (action === 'like') {
      if (typeof likesLeft === 'number') setLikesLeft((n) => Math.max(0, n - 1))
      const [a, b] = [user.id, current.id].sort()
      const { data: match } = await supabase.from('matches')
        .select('id').eq('user_a', a).eq('user_b', b).maybeSingle()
      if (match) setMatchWith(current)
    }

    setIndex((i) => i + 1)
    setActing(false)
  }

  const sharedInterests = current?.interests?.filter((i) => me?.interests?.includes(i)) ?? []
  const firstName = me?.full_name?.split(' ')[0]
  const outOfLikes = likesLeft === 0

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-lg px-4 pb-32 pt-6 lg:max-w-5xl lg:pb-10">

        {/* Greeting + likes left */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
              {greeting()}{firstName ? `, ${firstName}` : ''}
            </h1>
            <p className="mt-1 text-rose-800/70">
              {loading && picks.length === 0 ? 'Finding people who match your vibe…' : 'Best matches first. Browse as many as you like.'}
            </p>
          </div>
          {likesLeft !== undefined && (
            <p className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-rose-700 shadow-sm">
              <Heart size={15} />
              {likesLeft === null ? 'Unlimited likes' : `${likesLeft} of ${FREE_LIKES} likes left today`}
            </p>
          )}
        </div>

        {me?.verification_status === 'unverified' && (
          <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
            Your selfie is being reviewed. You can browse now, and others will see you once you’re verified.
          </div>
        )}
        {me?.verification_status === 'rejected' && (
          <div className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
            We couldn’t verify your selfie. Retake it with your face clearly visible, doing the pose shown.{' '}
            <Link to="/verify" className="font-semibold underline">Retake selfie</Link>
          </div>
        )}
        {outOfLikes && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-marigold-300/40 p-4 text-sm text-rose-900">
            <span>You’ve used today’s {FREE_LIKES} likes. Keep browsing and passing; likes reset in {countdown}.</span>
            <Link to="/premium" className="font-bold underline">Get unlimited likes</Link>
          </div>
        )}
        {error && !outOfLikes && <p className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        <div className="mt-6">
          {loading && !current ? (
            <PickSkeleton />
          ) : !current ? (
            <div className="card mx-auto max-w-lg p-10 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <Moon size={26} />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight">You’ve seen everyone for now</h2>
              <p className="mt-2 text-rose-800/70">
                New people join every day, so check back soon. Meanwhile, say hi to your matches.
              </p>
              <Link to="/matches" className="btn-primary mt-6">Open matches</Link>
            </div>
          ) : (
            <div key={current.id} className="pick-in grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">

              {/* LEFT: photo, name, actions (stays in place on laptops) */}
              <div className="lg:sticky lg:top-24">
                <div className="relative h-96 overflow-hidden rounded-[1.75rem] bg-rose-200 shadow-lg shadow-rose-900/10 lg:h-[30rem]">
                  {current.previewUrl && (
                    <img src={current.previewUrl} alt="" className="h-full w-full scale-110 object-cover blur-2xl" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-rose-900/90 via-rose-900/10 to-transparent" />

                  <div className="absolute left-4 top-4"><VibeRing score={current.score} /></div>
                  <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-white/85 px-3 py-1 text-xs font-medium text-rose-900">
                    <Lock size={12} /> Unlocks when you both reply
                  </span>

                  <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                    <h2 className="flex items-center gap-2 text-4xl font-extrabold tracking-tight">
                      {current.full_name}, {getAge(current.dob)}
                      {current.verification_status === 'verified' && (
                        <BadgeCheck size={28} className="text-marigold-300" aria-label="Verified" />
                      )}
                    </h2>
                    <p className="mt-1 flex items-center gap-1 text-white/85">
                      <MapPin size={15} /> {[current.area, current.city].filter(Boolean).join(', ')}
                    </p>
                    {current.intent && (
                      <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-sm font-semibold backdrop-blur">
                        {intentLabel(current.intent)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Pass / Like: floating on phones, under the photo on laptops */}
                <div className="fixed inset-x-0 bottom-24 z-10 flex items-end justify-center gap-8 md:bottom-8 lg:static lg:mt-6">
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => act('pass')} disabled={acting} aria-label="Pass"
                      className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-rose-200 bg-white text-rose-800 shadow-lg shadow-rose-900/10 hover:border-rose-300 disabled:opacity-50">
                      <X size={28} />
                    </button>
                    <span className="hidden text-sm font-semibold text-rose-800/60 lg:block">Pass</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => act('like')} disabled={acting || outOfLikes}
                      aria-label={outOfLikes ? 'Out of likes for today' : 'Like'}
                      className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-600 text-white shadow-xl shadow-rose-600/30 hover:bg-rose-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
                      <Heart size={34} fill="currentColor" />
                    </button>
                    <span className="hidden text-sm font-semibold text-rose-800/60 lg:block">
                      {outOfLikes ? 'Out of likes' : 'Like'}
                    </span>
                  </div>
                </div>
              </div>

              {/* RIGHT: everything about them */}
              <div className="space-y-5">
                {(reasons.length > 0 || sharedInterests.length > 0) && (
                  <section className="card p-6">
                    <h3 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-rose-700">
                      <Sparkles size={20} /> Why you vibe
                    </h3>
                    <ul className="mt-4 space-y-3">
                      {reasons.map((r) => (
                        <li key={r.question} className="flex gap-3">
                          <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-marigold-300 text-rose-900">
                            <Check size={14} strokeWidth={3} />
                          </span>
                          <span>
                            <span className="text-rose-800/70">{r.question}</span>{' '}
                            You both said <b>{r.shared_answer}</b>.
                          </span>
                        </li>
                      ))}
                      {sharedInterests.length > 0 && (
                        <li className="flex gap-3">
                          <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-marigold-300 text-rose-900">
                            <Check size={14} strokeWidth={3} />
                          </span>
                          <span>You both enjoy <b>{sharedInterests.join(', ')}</b>.</span>
                        </li>
                      )}
                    </ul>
                  </section>
                )}

                {current.bio && (
                  <section className="card p-6">
                    <h3 className="text-sm font-bold text-rose-800/60">About {current.full_name}</h3>
                    <p className="mt-2 text-xl leading-relaxed">{current.bio}</p>
                  </section>
                )}

                {current.prompts.map((p) => (
                  <section key={p.question} className="card p-6">
                    <h3 className="text-sm font-bold text-rose-800/60">{p.question}</h3>
                    <p className="mt-2 text-2xl font-bold leading-snug tracking-tight">{p.answer}</p>
                  </section>
                ))}

                {current.interests?.length > 0 && (
                  <section className="card p-6">
                    <h3 className="text-sm font-bold text-rose-800/60">Interests</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {current.interests.map((i) => {
                        const shared = sharedInterests.includes(i)
                        return (
                          <span key={i} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                            shared ? 'bg-marigold-300 text-rose-900' : 'bg-rose-50 text-rose-800'}`}>
                            {i}{shared && ' (you too)'}
                          </span>
                        )
                      })}
                    </div>
                  </section>
                )}

                <button onClick={() => setReporting(true)}
                  className="mx-auto flex items-center gap-1 text-xs text-rose-800/50 hover:text-red-600">
                  <Flag size={12} /> Report this profile
                </button>
              </div>

              {reporting && (
                <ReportModal targetId={current.id} targetName={current.full_name}
                  onClose={() => setReporting(false)}
                  onDone={() => { setReporting(false); setIndex((i) => i + 1) }} />
              )}
            </div>
          )}
        </div>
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
              <button onClick={() => setMatchWith(null)} className="btn-secondary flex-1">Keep browsing</button>
              <Link to="/matches" className="btn-primary flex-1">Say hi</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}