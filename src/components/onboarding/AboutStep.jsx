import { useEffect, useState } from 'react'
import { Check, Compass, Gem, HeartHandshake, MapPin } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { INTENTS, INTERESTS, MIN_INTERESTS, MAX_INTERESTS } from '../../lib/constants'
import StepButtons from './StepButtons'
import { Chip, ErrorText, StepHeader } from './ui'

const INTENT_ICONS = { serious: HeartHandshake, open: Compass, marriage: Gem, new_in_city: MapPin }

export default function AboutStep({ userId, onNext, onBack }) {
  const [intent, setIntent] = useState('')
  const [bio, setBio] = useState('')
  const [interests, setInterests] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('intent, bio, interests').eq('id', userId).single()
      .then(({ data }) => {
        if (!data) return
        setIntent(data.intent ?? '')
        setBio(data.bio ?? '')
        setInterests(data.interests ?? [])
      })
  }, [userId])

  function toggleInterest(item) {
    if (interests.includes(item)) setInterests(interests.filter((i) => i !== item))
    else if (interests.length < MAX_INTERESTS) setInterests([...interests, item])
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!intent) return setError('Choose what you’re looking for.')
    if (interests.length < MIN_INTERESTS) return setError(`Pick at least ${MIN_INTERESTS} interests.`)
    setLoading(true)
    const { error } = await supabase.from('profiles').update({ intent, bio: bio.trim(), interests }).eq('id', userId)
    setLoading(false)
    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <StepHeader title="What are you looking for?" subtitle="Everyone sees this, so there are no mixed signals." />

      <div className="grid gap-3 sm:grid-cols-2">
        {INTENTS.map((i) => {
          const Icon = INTENT_ICONS[i.value]
          const selected = intent === i.value
          return (
            <button type="button" key={i.value} onClick={() => setIntent(i.value)} aria-pressed={selected}
              className={`relative flex gap-3 rounded-2xl border-2 p-4 text-left ${
                selected ? 'border-rose-600 bg-rose-50' : 'border-rose-100 bg-white hover:border-rose-300'}`}>
              <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${
                selected ? 'bg-rose-600 text-white' : 'bg-rose-100 text-rose-700'}`}>
                <Icon size={20} />
              </span>
              <span>
                <span className="block font-bold">{i.label}</span>
                <span className="block text-sm text-rose-800/70">{i.desc}</span>
              </span>
              {selected && <Check size={18} className="absolute right-3 top-3 text-rose-600" />}
            </button>
          )
        })}
      </div>

      <div>
        <label htmlFor="bio" className="label">A few lines about you <span className="font-normal text-rose-800/60">(optional)</span></label>
        <textarea id="bio" rows={3} maxLength={500} className="field"
          placeholder="What does a good week look like for you?"
          value={bio} onChange={(e) => setBio(e.target.value)} />
        <p className="mt-1 text-right text-xs text-rose-800/50">{bio.length}/500</p>
      </div>

      <fieldset>
        <div className="flex items-baseline justify-between">
          <legend className="label">Your interests</legend>
          <span className={`text-sm font-semibold ${interests.length >= MIN_INTERESTS ? 'text-rose-600' : 'text-rose-800/60'}`}>
            {interests.length} of {MAX_INTERESTS}
          </span>
        </div>
        <p className="mb-3 text-sm text-rose-800/60">Pick {MIN_INTERESTS} to {MAX_INTERESTS}. Shared interests raise your vibe score.</p>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((item) => (
            <Chip key={item} small selected={interests.includes(item)} onClick={() => toggleInterest(item)}>
              {item}
            </Chip>
          ))}
        </div>
      </fieldset>

      <ErrorText>{error}</ErrorText>
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}