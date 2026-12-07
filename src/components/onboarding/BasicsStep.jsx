import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { CITIES, GENDERS } from '../../lib/constants'
import { getAge, maxDobFor18 } from '../../lib/utils'
import StepButtons from './StepButtons'
import { Chip, ErrorText, StepHeader } from './ui'

export default function BasicsStep({ userId, onNext, onBack }) {
  const [form, setForm] = useState({
    full_name: '', dob: '', gender: '', interested_in: [],
    city: '', area: '', pref_age_min: 21, pref_age_max: 35,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }))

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
    if (!form.full_name.trim()) return setError('Enter your first name.')
    if (!form.dob || getAge(form.dob) < 18) return setError('You need to be 18 or older to use Vibely.')
    if (!form.gender) return setError('Choose how you identify.')
    if (form.interested_in.length === 0) return setError('Choose who you’d like to meet.')
    if (!form.city) return setError('Choose your city.')
    const min = Number(form.pref_age_min)
    const max = Number(form.pref_age_max)
    if (min < 18 || max > 60 || min > max) return setError('Set an age range between 18 and 60.')

    setLoading(true)
    const { error } = await supabase.from('profiles').update({
      full_name: form.full_name.trim(), dob: form.dob, gender: form.gender,
      interested_in: form.interested_in, city: form.city, area: form.area.trim(),
      pref_age_min: min, pref_age_max: max,
    }).eq('id', userId)
    setLoading(false)
    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <StepHeader title="Let’s start with the basics" subtitle="Only your first name and age are shown on your profile." />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="label">First name</label>
          <input id="name" className="field" placeholder="e.g. Riya" autoComplete="given-name"
            value={form.full_name} onChange={(e) => update('full_name', e.target.value)} />
        </div>
        <div>
          <label htmlFor="dob" className="label">Date of birth</label>
          <input id="dob" type="date" className="field" max={maxDobFor18()}
            value={form.dob} onChange={(e) => update('dob', e.target.value)} />
        </div>
      </div>

      <fieldset>
        <legend className="label">I am a</legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <Chip key={g.value} selected={form.gender === g.value} onClick={() => update('gender', g.value)}>
              {g.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">I’d like to meet <span className="font-normal text-rose-800/60">(choose one or more)</span></legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <Chip key={g.value} selected={form.interested_in.includes(g.value)} onClick={() => toggleInterestedIn(g.value)}>
              {g.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="city" className="label">City</label>
          <select id="city" className="field" value={form.city} onChange={(e) => update('city', e.target.value)}>
            <option value="">Choose your city</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="area" className="label">Area <span className="font-normal text-rose-800/60">(optional)</span></label>
          <input id="area" className="field" placeholder="e.g. Koramangala"
            value={form.area} onChange={(e) => update('area', e.target.value)} />
        </div>
      </div>

      <fieldset>
        <legend className="label">Show me people aged</legend>
        <div className="flex items-center gap-3">
          <input type="number" min={18} max={60} aria-label="Minimum age" className="field w-28 text-center text-lg font-bold"
            value={form.pref_age_min} onChange={(e) => update('pref_age_min', e.target.value)} />
          <span className="font-semibold text-rose-800/60">to</span>
          <input type="number" min={18} max={60} aria-label="Maximum age" className="field w-28 text-center text-lg font-bold"
            value={form.pref_age_max} onChange={(e) => update('pref_age_max', e.target.value)} />
        </div>
      </fieldset>

      <ErrorText>{error}</ErrorText>
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}