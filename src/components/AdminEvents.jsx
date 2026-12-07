import { useCallback, useEffect, useState } from 'react'
import { CalendarPlus, ChevronDown,MapPin, Trash2, Users } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { getAge } from '../lib/utils'
const FALLBACK_CATEGORIES = ['outdoors', 'food', 'games', 'culture']

// "2026-12-10T19:00" for <input type="datetime-local">, in the admin's local time
function localInputValue(date) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}

function formatWhen(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })
}

const EMPTY = { title: '', description: '', category: '', area: '', startsAt: '', capacity: 16, price: 0 }

export default function AdminEvents() {
  const [events, setEvents] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
    const [openId, setOpenId] = useState(null)       // which event's attendee list is open
  const [attendees, setAttendees] = useState({})   // { eventId: [people] }
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_events')
    if (error) return setError(error.message)
    setEvents(data ?? [])
  }, [])

  useEffect(() => { load() }, [load])

  // Use the categories the Meetups page already uses, so filters keep working
  const existing = [...new Set(events.map((e) => e.category).filter(Boolean))]
  const categories = existing.length > 0 ? existing : FALLBACK_CATEGORIES
  const category = form.category || categories[0]

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  async function createEvent(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!form.startsAt) return setError('Choose a date and time.')
    setSaving(true)
    const { error } = await supabase.rpc('admin_create_event', {
      p_title: form.title,
      p_description: form.description,
      p_category: category,
      p_area: form.area,
      p_starts_at: new Date(form.startsAt).toISOString(),
      p_capacity: Number(form.capacity),
      p_price: Number(form.price),
    })
    setSaving(false)
    if (error) return setError(error.message)
    setForm(EMPTY)
    setNotice('Event published. It’s now on the Meetups page.')
    load()
  }

  async function cancelEvent(ev) {
    const extra = ev.going > 0 ? ` ${ev.going} ${ev.going === 1 ? 'person has' : 'people have'} joined.` : ''
    if (!window.confirm(`Cancel "${ev.title}"?${extra} It will be removed from Meetups.`)) return
    const { error } = await supabase.rpc('admin_delete_event', { p_event_id: ev.id })
    if (error) return setError(error.message)
    load()
  }
    async function toggleAttendees(ev) {
    if (openId === ev.id) return setOpenId(null)
    setOpenId(ev.id)
    const { data, error } = await supabase.rpc('admin_event_attendees', { p_event_id: ev.id })
    if (error) return setError(error.message)
    setAttendees((a) => ({ ...a, [ev.id]: data ?? [] }))
  }
  const now = Date.now()
  const upcoming = events.filter((e) => new Date(e.starts_at).getTime() > now)
  const past = events.filter((e) => new Date(e.starts_at).getTime() <= now).reverse()

  return (
    <div className="mt-4 space-y-6">
      {/* New event form */}
      <form onSubmit={createEvent} className="space-y-4 rounded-xl bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
          <CalendarPlus size={20} /> New meetup
        </h2>

        <div>
          <label htmlFor="ev-title" className="label">Title</label>
          <input id="ev-title" className="field" value={form.title} onChange={update('title')}
            placeholder="Sunrise walk at Cubbon Park" maxLength={80} required />
        </div>

        <div>
          <label htmlFor="ev-desc" className="label">Description</label>
          <textarea id="ev-desc" className="field" rows={3} value={form.description} onChange={update('description')}
            placeholder="What happens, who it’s for, what to bring." maxLength={300} required />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ev-cat" className="label">Category</label>
            <select id="ev-cat" className="field capitalize" value={category} onChange={update('category')}>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ev-area" className="label">Area / venue</label>
            <input id="ev-area" className="field" value={form.area} onChange={update('area')}
              placeholder="Koramangala" maxLength={60} required />
          </div>
          <div>
            <label htmlFor="ev-when" className="label">Date and time</label>
            <input id="ev-when" type="datetime-local" className="field" value={form.startsAt}
              min={localInputValue(new Date())} onChange={update('startsAt')} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-cap" className="label">Spots</label>
              <input id="ev-cap" type="number" className="field" min={2} max={100}
                value={form.capacity} onChange={update('capacity')} required />
            </div>
            <div>
              <label htmlFor="ev-price" className="label">Price (₹, 0 = free)</label>
              <input id="ev-price" type="number" className="field" min={0}
                value={form.price} onChange={update('price')} required />
            </div>
          </div>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>}

        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
          {saving ? 'Publishing…' : 'Publish meetup'}
        </button>
        <p className="text-xs text-gray-500">Only verified members can join. Price is paid at the venue.</p>
      </form>

      {/* Upcoming */}
      <section>
        <h2 className="text-lg font-bold text-gray-800">Upcoming ({upcoming.length})</h2>
        {upcoming.length === 0 && <p className="mt-2 text-gray-500">No upcoming meetups. Create one above.</p>}
        <ul className="mt-3 space-y-3">
          {upcoming.map((ev) => (
                        <li key={ev.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold capitalize text-rose-600">{ev.category}</p>
                  <p className="font-semibold text-gray-800">{ev.title}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-gray-500">
                    <span>{formatWhen(ev.starts_at)}</span>
                    <span className="flex items-center gap-1"><MapPin size={13} /> {ev.area}</span>
                    <span>{ev.price > 0 ? `₹${ev.price}` : 'Free'}</span>
                    <span className="flex items-center gap-1">
                      <Users size={13} /> {ev.going} going · {Math.max(0, ev.capacity - ev.going)} spots left
                    </span>
                  </p>
                </div>
                <button type="button" onClick={() => cancelEvent(ev)}
                  className="flex items-center gap-1 rounded-full border border-red-200 px-3 py-1 text-sm text-red-600 hover:bg-red-50">
                  <Trash2 size={14} /> Cancel
                </button>
              </div>

              {ev.going > 0 && (
                <button type="button" onClick={() => toggleAttendees(ev)} aria-expanded={openId === ev.id}
                  className="mt-3 flex items-center gap-1 text-sm font-semibold text-rose-600 hover:underline">
                  <ChevronDown size={16} className={openId === ev.id ? 'rotate-180' : ''} />
                  {openId === ev.id ? 'Hide' : 'See'} who’s going
                </button>
              )}

              {openId === ev.id && (
                <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-100">
                  {!attendees[ev.id] ? (
                    <li className="px-3 py-2 text-sm text-gray-500">Loading…</li>
                  ) : attendees[ev.id].map((p, i) => (
                    <li key={p.user_id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span><span className="text-gray-400">{i + 1}.</span> <b>{p.full_name}</b>, {getAge(p.dob)}</span>
                      <span className="text-gray-400">joined {new Date(p.joined_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Past */}
      {past.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-gray-500">Past meetups ({past.length})</summary>
          <ul className="mt-3 space-y-2 opacity-60">
            {past.map((ev) => (
              <li key={ev.id} className="rounded-xl bg-white p-3 text-sm shadow-sm">
                <b>{ev.title}</b> · {formatWhen(ev.starts_at)} · {ev.going} went
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}