import { useCallback, useEffect, useState } from 'react'
import { Check, Clock, Dices, MapPin, Mountain, Palette, Ticket, Users, UtensilsCrossed } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import NavBar from '../components/NavBar'

const CATEGORIES = ['All', 'Outdoors', 'Food', 'Games', 'Culture']
const CATEGORY_ICONS = { Outdoors: Mountain, Food: UtensilsCrossed, Games: Dices, Culture: Palette }

function Attendee({ person }) {
  return (
    <span className="-ml-2 h-8 w-8 overflow-hidden rounded-full border-2 border-white bg-rose-200 first:ml-0">
      {person?.previewUrl && <img src={person.previewUrl} alt="" className="h-full w-full scale-125 object-cover blur-[2px]" />}
    </span>
  )
}

export default function Meetups() {
  const { user } = useAuth()
  const [me, setMe] = useState(null)
  const [events, setEvents] = useState([])
  const [rsvps, setRsvps] = useState([])
  const [people, setPeople] = useState({})
  const [filter, setFilter] = useState('All')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data: profile } = await supabase.from('profiles').select('city, verification_status').eq('id', user.id).single()
    setMe(profile)

    const { data: evs } = await supabase.from('events').select('*')
      .gte('starts_at', new Date().toISOString()).order('starts_at')
    const list = evs ?? []
    setEvents(list)

    if (list.length > 0) {
      const { data: rs } = await supabase.from('event_rsvps').select('event_id, user_id').in('event_id', list.map((e) => e.id))
      setRsvps(rs ?? [])
      const ids = [...new Set((rs ?? []).map((r) => r.user_id))]
      if (ids.length > 0) {
        const [{ data: profs }, { data: photos }] = await Promise.all([
          supabase.from('profiles').select('id, full_name').in('id', ids),
          supabase.from('photos').select('user_id, path, position').in('user_id', ids).order('position'),
        ])
        const map = {}
        for (const p of profs ?? []) {
          const photo = photos?.find((x) => x.user_id === p.id)
          map[p.id] = {
            name: p.full_name,
            previewUrl: photo ? supabase.storage.from('previews').getPublicUrl(photo.path).data.publicUrl : null,
          }
        }
        setPeople(map)
      }
    }
    setLoading(false)
  }, [user.id])

  useEffect(() => { load() }, [load])

  async function toggle(event, going) {
    setBusyId(event.id)
    setError('')
    const { error } = going
      ? await supabase.from('event_rsvps').delete().eq('event_id', event.id).eq('user_id', user.id)
      : await supabase.from('event_rsvps').insert({ event_id: event.id, user_id: user.id })
    setBusyId(null)
    if (error) return setError(error.message)
    load()
  }

  const inMyCity = events.filter((e) => e.city === me?.city)
  const shown = inMyCity.filter((e) => filter === 'All' || e.category === filter)
  const myEvents = inMyCity.filter((e) => rsvps.some((r) => r.event_id === e.id && r.user_id === user.id))

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-lg px-4 pb-10 pt-6 md:max-w-3xl">
        <h1 className="text-4xl font-extrabold tracking-tight">Meetups</h1>
        <p className="mt-1 max-w-xl text-rose-800/70">
          Small group plans with verified members. A relaxed way to meet people, for friendship or more.
        </p>

        {error && <p className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        {loading ? (
          <div className="mt-6 space-y-4 motion-safe:animate-pulse">
            {[1, 2, 3].map((i) => <div key={i} className="h-40 rounded-[1.75rem] bg-white" />)}
          </div>
        ) : inMyCity.length === 0 ? (
          <div className="card mt-6 p-8 text-center">
            <h2 className="text-2xl font-extrabold tracking-tight">Meetups are starting in Bengaluru</h2>
            <p className="mt-2 text-rose-800/70">
              We’re launching city by city. We’ll let you know when meetups come to {me?.city || 'your city'}.
            </p>
          </div>
        ) : (
          <>
            {myEvents.length > 0 && (
              <p className="mt-5 flex items-center gap-2 rounded-2xl bg-marigold-300 px-4 py-3 font-semibold text-rose-900">
                <Ticket size={18} /> You’re going to {myEvents.length} {myEvents.length === 1 ? 'meetup' : 'meetups'}
              </p>
            )}

            <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map((c) => (
                <button key={c} onClick={() => setFilter(c)} aria-pressed={filter === c}
                  className={`flex-shrink-0 rounded-full border-2 px-4 py-1.5 text-sm font-semibold ${
                    filter === c ? 'border-rose-600 bg-rose-600 text-white' : 'border-rose-100 bg-white text-rose-800 hover:border-rose-300'}`}>
                  {c}
                </button>
              ))}
            </div>

            <ul className="mt-5 space-y-4">
              {shown.map((e) => {
                const start = new Date(e.starts_at)
                const goingList = rsvps.filter((r) => r.event_id === e.id)
                const going = goingList.some((r) => r.user_id === user.id)
                const spotsLeft = e.capacity - goingList.length
                const Icon = CATEGORY_ICONS[e.category]
                return (
                  <li key={e.id} className="card flex gap-4 p-5 md:p-6">
                    {/* Date block */}
                    <div className="flex w-16 flex-shrink-0 flex-col items-center rounded-2xl bg-rose-600 py-2 text-white">
                      <span className="text-xs font-semibold">{start.toLocaleDateString('en-IN', { month: 'short' })}</span>
                      <span className="text-3xl font-extrabold leading-none">{start.getDate()}</span>
                      <span className="text-xs">{start.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-rose-600">
                        {Icon && <Icon size={15} />} {e.category}
                      </p>
                      <h2 className="mt-0.5 text-xl font-extrabold leading-snug tracking-tight">{e.title}</h2>
                      <p className="mt-1 text-rose-800/75">{e.description}</p>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-rose-800/70">
                        <span className="flex items-center gap-1"><Clock size={14} /> {start.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                        <span className="flex items-center gap-1"><MapPin size={14} /> {e.area}</span>
                        <span className="flex items-center gap-1"><Ticket size={14} /> {e.price === 0 ? 'Free' : `₹${e.price}, pay at the venue`}</span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <div className="flex">
                            {goingList.slice(0, 5).map((r) => <Attendee key={r.user_id} person={people[r.user_id]} />)}
                          </div>
                          <span className="flex items-center gap-1 text-sm text-rose-800/70">
                            <Users size={14} /> {goingList.length} going · {spotsLeft > 0 ? `${spotsLeft} spots left` : 'Full'}
                          </span>
                        </div>

                        <button onClick={() => toggle(e, going)} disabled={busyId === e.id || (!going && spotsLeft <= 0)}
                          className={going ? 'btn-secondary px-5 py-2 text-sm' : 'btn-primary px-5 py-2 text-sm'}>
                          {going ? <><Check size={16} /> Going</> : spotsLeft > 0 ? 'Join' : 'Full'}
                        </button>
                      </div>

                      {going && <p className="mt-2 text-xs text-rose-800/60">Can’t make it? Tap “Going” to free your spot for someone else.</p>}
                    </div>
                  </li>
                )
              })}
              {shown.length === 0 && <p className="text-rose-800/60">No {filter.toLowerCase()} meetups right now.</p>}
            </ul>

            {me?.verification_status !== 'verified' && (
              <p className="mt-6 text-sm text-rose-800/60">Meetups are for verified members. You can join once your selfie is approved.</p>
            )}
          </>
        )}
      </main>
    </div>
  )
}