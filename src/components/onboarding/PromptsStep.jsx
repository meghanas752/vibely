import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { PROMPTS } from '../../lib/constants'
import StepButtons from './StepButtons'
import { ErrorText, StepHeader } from './ui'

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
    supabase.from('prompts').select('question, answer').eq('user_id', userId).order('created_at')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setItems(EMPTY.map((p, i) => (data[i] ? { question: data[i].question, answer: data[i].answer } : p)))
        }
      })
  }, [userId])

  const updateItem = (index, field, value) =>
    setItems(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (new Set(items.map((i) => i.question)).size !== items.length) return setError('Choose 3 different prompts.')
    if (items.some((i) => !i.answer.trim())) return setError('Answer all 3 prompts.')
    setLoading(true)
    await supabase.from('prompts').delete().eq('user_id', userId)
    const { error } = await supabase.from('prompts').insert(
      items.map((i) => ({ user_id: userId, question: i.question, answer: i.answer.trim() }))
    )
    setLoading(false)
    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <StepHeader title="Show your personality" subtitle="People read these before they see your photos, so make them count." />

      {items.map((item, index) => (
        <div key={index} className="rounded-2xl border-2 border-rose-100 bg-rose-50/50 p-4">
          <label htmlFor={`prompt-${index}`} className="sr-only">Prompt {index + 1}</label>
          <select id={`prompt-${index}`} value={item.question}
            onChange={(e) => updateItem(index, 'question', e.target.value)}
            className="field border-transparent bg-transparent px-0 text-lg font-bold shadow-none">
            {PROMPTS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <textarea rows={2} maxLength={300} aria-label={`Your answer to: ${item.question}`}
            placeholder="Your answer"
            value={item.answer} onChange={(e) => updateItem(index, 'answer', e.target.value)}
            className="field mt-2" />
          <p className="mt-1 text-right text-xs text-rose-800/50">{item.answer.length}/300</p>
        </div>
      ))}

      <ErrorText>{error}</ErrorText>
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}