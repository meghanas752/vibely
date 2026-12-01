import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { CITIES, GENDERS } from '../../lib/constants'
import { getAge, maxDobFor18 } from '../../lib/utils'
import StepButtons from './StepButtons'

const input = 'w-full rounded-lg border px-4 py-2 focus:outline-rose-500'

export default function BasicsStep({ userId, onNext, onBack }) {
  const [form, setForm] = useState({
    full_name: '', dob: '', gender: '', interested_in: [],
    city: '', area: '', pref_age_min: 21, pref_age_max: 35,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Load anything already saved (so users can resume)
  useEffect(() => {
    supabase.from('profiles')
      .select('full_name, dob, gender, interested_in, city, area, pref_age_min, pref_age_max')
      .eq('id', userId).single()
      .then(({ data }) => {
        if (!data) return
        setForm({
          full_name: data.full_name ?? '',
          dob: data.dob ?? '',
          gender: data.gender ?? '',
          interested_in: data.interested_in ?? [],
          city: data.city ?? '',
          area: data.area ?? '',
          pref_age_min: data.pref_age_min ?? 21,
          pref_age_max: data.pref_age_max ?? 35,
        })
      })
  }, [userId])

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  function toggleInterestedIn(value) {
    setForm((f) => ({
      ...f,
      interested_in: f.interested_in.includes(value)
        ? f.interested_in.filter((v) => v !== value)
        : [...f.interested_in, value],
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!form.full_name.trim()) return setError('Please enter your first name.')
    if (!form.dob || getAge(form.dob) < 18) return setError('You must be 18 or older to use Vibely.')
    if (!form.gender) return setError('Please select your gender.')
    if (form.interested_in.length === 0) return setError('Please select who you are interested in.')
    if (!form.city) return setError('Please select your city.')
    const min = Number(form.pref_age_min)
    const max = Number(form.pref_age_max)
    if (min < 18 || max > 60 || min > max) return setError('Please enter a valid age range between 18 and 60.')

    setLoading(true)
    const { error } = await supabase.from('profiles').update({
      full_name: form.full_name.trim(),
      dob: form.dob,
      gender: form.gender,
      interested_in: form.interested_in,
      city: form.city,
      area: form.area.trim(),
      pref_age_min: min,
      pref_age_max: max,
    }).eq('id', userId)
    setLoading(false)

    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl font-semibold text-gray-800">Let's start with the basics</h2>

      <div>
        <label className="text-sm font-medium text-gray-700">First name</label>
        <input className={input} value={form.full_name}
          onChange={(e) => update('full_name', e.target.value)} placeholder="e.g. Riya" />
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">Date of birth</label>
        <input type="date" className={input} value={form.dob} max={maxDobFor18()}
          onChange={(e) => update('dob', e.target.value)} />
        <p className="mt-1 text-xs text-gray-500">Only your age is shown on your profile.</p>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">I am a</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <button type="button" key={g.value} onClick={() => update('gender', g.value)}
              className={`rounded-full border px-4 py-1 ${form.gender === g.value
                ? 'border-rose-600 bg-rose-600 text-white' : 'border-gray-300 text-gray-700'}`}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">Interested in (choose one or more)</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <button type="button" key={g.value} onClick={() => toggleInterestedIn(g.value)}
              className={`rounded-full border px-4 py-1 ${form.interested_in.includes(g.value)
                ? 'border-rose-600 bg-rose-600 text-white' : 'border-gray-300 text-gray-700'}`}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium text-gray-700">City</label>
          <select className={input} value={form.city} onChange={(e) => update('city', e.target.value)}>
            <option value="">Select</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-gray-700">Area (optional)</label>
          <input className={input} value={form.area}
            onChange={(e) => update('area', e.target.value)} placeholder="e.g. Koramangala" />
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">Show me people aged</label>
        <div className="flex items-center gap-2">
          <input type="number" className={input} value={form.pref_age_min} min={18} max={60}
            onChange={(e) => update('pref_age_min', e.target.value)} />
          <span className="text-gray-500">to</span>
          <input type="number" className={input} value={form.pref_age_max} min={18} max={60}
            onChange={(e) => update('pref_age_max', e.target.value)} />
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}