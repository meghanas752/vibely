import { useEffect, useMemo, useState } from 'react'
import { CalendarHeart, MapPin, ShieldCheck, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { DATE_SPOTS } from '../lib/constants'

export default function DatePlanner({ match, myId, onClose, onPlanned }) {
  const [profiles, setProfiles] = useState([])
  const [place, setPlace] = useState('')
  const [area, setArea] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('18:00')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('id, interests, area').in('id', [myId, match.other_id])
      .then(({ data }) => setProfiles(data ?? []))
  }, [myId, match.other_id])

  // Suggest spots that fit shared interests or either person's area
  const suggestions = useMemo(() => {
    const me = profiles.find((p) => p.id === myId)
    const them = profiles.find((p) => p.id === match.other_id)
    const shared = (me?.interests ?? []).filter((i) => (them?.interests ?? []).includes(i))
    const areas = [me?.area, them?.area].filter(Boolean)

    return DATE_SPOTS
      .map((s) => {
        const tag = s.tags.find((t) => shared.includes(t))
        const reason = tag ? `You both like ${tag}` : areas.includes(s.area) ? `Near ${s.area}` : null
        return { ...s, reason }
      })
      .sort((a, b) => (b.reason ? 1 : 0) - (a.reason ? 1 : 0))
      .slice(0, 6)
  }, [profiles, myId, match.other_id])

  const today = new Date().toISOString().split('T')[0]

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!place.trim()) return setError('Choose a suggestion or type a place.')
    if (!date || !time) return setError('Choose a day and time.')
    setSaving(true)
    const { error } = await supabase.rpc('propose_date', {
      p_match_id: match.match_id,
      p_place: place.trim(),
      p_area: area,
      p_time: new Date(`${date}T${time}`).toISOString(),
    })
    setSaving(false)
    if (error) return setError(error.message)
    onPlanned()
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-rose-900/60 sm:items-center sm:px-4">
      <form onSubmit={submit}
        className="max-h-[92dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-t-[1.75rem] bg-white p-6 sm:rounded-[1.75rem] sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
              <CalendarHeart className="text-rose-600" /> Plan a date with {match.other_name}
            </h2>
            <p className="mt-1 text-rose-800/70">They’ll get your suggestion in the chat and can accept or decline.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-rose-50"><X size={22} /></button>
        </div>

        <fieldset>
          <legend className="label">Ideas for you two</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((s) => {
              const active = place === s.name
              return (
                <button type="button" key={s.name} aria-pressed={active}
                  onClick={() => { setPlace(s.name); setArea(s.area) }}
                  className={`rounded-2xl border-2 p-3 text-left ${active ? 'border-rose-600 bg-rose-50' : 'border-rose-100 hover:border-rose-300'}`}>
                  <span className="block font-bold leading-snug">{s.name}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-rose-800/60"><MapPin size={12} /> {s.area}</span>
                  {s.reason && <span className="mt-1.5 inline-block rounded-full bg-marigold-300 px-2 py-0.5 text-xs font-semibold text-rose-900">{s.reason}</span>}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="place" className="label">Or type a place</label>
          <input id="place" className="field" placeholder="e.g. a café near your office" maxLength={120}
            value={place} onChange={(e) => { setPlace(e.target.value); setArea('') }} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="date" className="label">Day</label>
            <input id="date" type="date" min={today} className="field" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="time" className="label">Time</label>
            <input id="time" type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>

        <p className="flex gap-2 rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">
          <ShieldCheck size={18} className="mt-0.5 flex-shrink-0 text-rose-600" />
          For a first date, choose a busy public place, arrange your own transport, and tell a friend. Once it’s confirmed, you can share the plan in one tap.
        </p>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button disabled={saving} className="btn-primary w-full py-4">{saving ? 'Sending…' : 'Send date idea'}</button>
      </form>
    </div>
  )
}