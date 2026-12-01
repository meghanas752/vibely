import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { INTENTS, INTERESTS, MIN_INTERESTS, MAX_INTERESTS } from '../../lib/constants'
import StepButtons from './StepButtons'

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
    if (!intent) return setError('Please choose what you are looking for.')
    if (interests.length < MIN_INTERESTS) return setError(`Please pick at least ${MIN_INTERESTS} interests.`)

    setLoading(true)
    const { error } = await supabase.from('profiles')
      .update({ intent, bio: bio.trim(), interests })
      .eq('id', userId)
    setLoading(false)

    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <h2 className="text-xl font-semibold text-gray-800">What are you looking for?</h2>

      <div className="space-y-2">
        {INTENTS.map((i) => (
          <button type="button" key={i.value} onClick={() => setIntent(i.value)}
            className={`w-full rounded-xl border p-3 text-left ${intent === i.value
              ? 'border-rose-600 bg-rose-50' : 'border-gray-200'}`}>
            <p className="font-semibold text-gray-800">{i.label}</p>
            <p className="text-sm text-gray-500">{i.desc}</p>
          </button>
        ))}
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">Short bio (optional)</label>
        <textarea rows={3} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)}
          placeholder="A few lines about you..."
          className="w-full rounded-lg border px-4 py-2 focus:outline-rose-500" />
        <p className="text-right text-xs text-gray-400">{bio.length}/500</p>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">
          Interests ({interests.length}/{MAX_INTERESTS}, pick at least {MIN_INTERESTS})
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          {INTERESTS.map((item) => (
            <button type="button" key={item} onClick={() => toggleInterest(item)}
              className={`rounded-full border px-3 py-1 text-sm ${interests.includes(item)
                ? 'border-rose-600 bg-rose-600 text-white' : 'border-gray-300 text-gray-700'}`}>
              {item}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}