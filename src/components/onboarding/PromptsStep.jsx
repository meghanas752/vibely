import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { PROMPTS } from '../../lib/constants'
import StepButtons from './StepButtons'

const EMPTY = [
  { question: PROMPTS[0], answer: '' },
  { question: PROMPTS[1], answer: '' },
  { question: PROMPTS[2], answer: '' },
]

export default function PromptsStep({ userId, onNext, onBack }) {
  const [items, setItems] = useState(EMPTY)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase.from('prompts').select('question, answer')
      .eq('user_id', userId).order('created_at')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setItems(EMPTY.map((p, i) => (data[i] ? { question: data[i].question, answer: data[i].answer } : p)))
        }
      })
  }, [userId])

  function updateItem(index, field, value) {
    setItems(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (new Set(items.map((i) => i.question)).size !== items.length) {
      return setError('Please choose 3 different prompts.')
    }
    if (items.some((i) => !i.answer.trim())) return setError('Please answer all 3 prompts.')

    setLoading(true)
    // Replace old prompts with the new ones
    await supabase.from('prompts').delete().eq('user_id', userId)
    const { error } = await supabase.from('prompts').insert(
      items.map((i) => ({ user_id: userId, question: i.question, answer: i.answer.trim() }))
    )
    setLoading(false)

    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <h2 className="text-xl font-semibold text-gray-800">Show your personality</h2>
      <p className="text-sm text-gray-600">These are shown before your photos, so make them count.</p>

      {items.map((item, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-gray-200 p-3">
          <select value={item.question} onChange={(e) => updateItem(index, 'question', e.target.value)}
            className="w-full rounded-lg border px-3 py-2 font-medium text-gray-800">
            {PROMPTS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <textarea rows={2} maxLength={300} value={item.answer}
            onChange={(e) => updateItem(index, 'answer', e.target.value)}
            placeholder="Your answer..."
            className="w-full rounded-lg border px-3 py-2 focus:outline-rose-500" />
        </div>
      ))}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}