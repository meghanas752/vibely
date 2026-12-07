import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Ban, Check, Flag, Lock, MapPin, Sparkles, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { INTENTS } from '../lib/constants'
import { getAge } from '../lib/utils'

const intentLabel = (value) => INTENTS.find((i) => i.value === value)?.label ?? ''

export default function ProfileSheet({ match, photos, reasons, myId, onClose, onReport, onBlock }) {
  const [profile, setProfile] = useState(null)
  const [prompts, setPrompts] = useState([])
  const [myInterests, setMyInterests] = useState([])
  const [active, setActive] = useState(0)
  const closeRef = useRef(null)

  // Load their full profile + prompts, and my interests (to highlight shared ones)
  useEffect(() => {
    async function load() {
      const [{ data: p }, { data: pr }, { data: mine }] = await Promise.all([
        supabase.from('profiles')
          .select('full_name, dob, area, city, bio, intent, interests, verification_status')
          .eq('id', match.other_id).single(),
        supabase.from('prompts').select('question, answer').eq('user_id', match.other_id),
        supabase.from('profiles').select('interests').eq('id', myId).single(),
      ])
      setProfile(p)
      setPrompts(pr ?? [])
      setMyInterests(mine?.interests ?? [])
    }
    load()
  }, [match.other_id, myId])

  // Close with Escape; focus the close button when it opens
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const photo = photos[active] ?? photos[0]
  const shared = profile?.interests?.filter((i) => myInterests.includes(i)) ?? []

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-rose-900/50" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label={`${match.other_name}'s profile`}
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full overflow-y-auto bg-rose-50 md:max-w-md md:shadow-2xl">

        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-rose-100 bg-white/95 px-4 py-3 backdrop-blur">
          <p className="font-bold">Profile</p>
          <button ref={closeRef} onClick={onClose} aria-label="Close profile"
            className="rounded-full p-2 text-rose-800 hover:bg-rose-50">
            <X size={22} />
          </button>
        </div>

        {/* Photos */}
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-rose-200">
          {photo?.url && (
            <img src={photo.url} alt={photo.blurred ? '' : `${match.other_name}, photo ${active + 1}`}
              className={`h-full w-full object-cover ${photo.blurred ? 'scale-110 blur-2xl' : ''}`} />
          )}
          {photo?.blurred && (
            <span className="absolute inset-x-0 bottom-4 mx-auto flex w-fit items-center gap-1.5 rounded-full bg-white/90 px-4 py-1.5 text-sm font-medium text-rose-900">
              <Lock size={14} /> Photos unlock when you both reply
            </span>
          )}
        </div>
        {!photo?.blurred && photos.length > 1 && (
          <div className="flex gap-2 overflow-x-auto bg-white px-4 py-3">
            {photos.map((p, i) => (
              <button key={p.url} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`}
                className={`h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl ${i === active ? 'ring-3 ring-rose-600' : 'opacity-70'}`}>
                <img src={p.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="space-y-4 p-4">
          {/* Name + basics */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight">
              {match.other_name}, {getAge(match.other_dob)}
              {profile?.verification_status === 'verified' && (
                <BadgeCheck size={24} className="text-rose-600" aria-label="Verified" />
              )}
            </h2>
            {profile && (
              <p className="mt-1 flex items-center gap-1 text-rose-800/70">
                <MapPin size={15} /> {[profile.area, profile.city].filter(Boolean).join(', ')}
              </p>
            )}
            {profile?.intent && (
              <span className="mt-3 inline-block rounded-full bg-rose-100 px-3 py-1 text-sm font-semibold text-rose-700">
                {intentLabel(profile.intent)}
              </span>
            )}
          </section>

          {/* Why you vibe */}
          {(reasons.length > 0 || shared.length > 0) && (
            <section className="card p-5">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-rose-700">
                <Sparkles size={18} /> Why you vibe
              </h3>
              <ul className="mt-3 space-y-2">
                {reasons.map((r) => (
                  <li key={r.question} className="flex gap-2">
                    <Check size={16} className="mt-1 flex-shrink-0 text-rose-600" />
                    <span><span className="text-rose-800/70">{r.question}</span> You both said <b>{r.shared_answer}</b>.</span>
                  </li>
                ))}
                {shared.length > 0 && (
                  <li className="flex gap-2">
                    <Check size={16} className="mt-1 flex-shrink-0 text-rose-600" />
                    <span>You both enjoy <b>{shared.join(', ')}</b>.</span>
                  </li>
                )}
              </ul>
            </section>
          )}

          {profile?.bio && (
            <section className="card p-5">
              <h3 className="text-sm font-bold text-rose-800/60">About {match.other_name}</h3>
              <p className="mt-2 text-lg leading-relaxed">{profile.bio}</p>
            </section>
          )}

          {prompts.map((p) => (
            <section key={p.question} className="card p-5">
              <h3 className="text-sm font-bold text-rose-800/60">{p.question}</h3>
              <p className="mt-2 text-xl font-bold leading-snug tracking-tight">{p.answer}</p>
            </section>
          ))}

          {profile?.interests?.length > 0 && (
            <section className="card p-5">
              <h3 className="text-sm font-bold text-rose-800/60">Interests</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.interests.map((i) => (
                  <span key={i} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                    shared.includes(i) ? 'bg-marigold-300 text-rose-900' : 'bg-rose-50 text-rose-800'}`}>
                    {i}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Safety */}
          <div className="flex gap-3 pb-6">
            <button onClick={onReport} className="btn-secondary flex-1 justify-center text-red-600">
              <Flag size={16} /> Report
            </button>
            <button onClick={onBlock} className="btn-secondary flex-1 justify-center text-red-600">
              <Ban size={16} /> Block
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}