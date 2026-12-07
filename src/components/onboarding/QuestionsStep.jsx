import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import StepButtons from './StepButtons'
import { Chip, ErrorText, StepHeader } from './ui'

const IMPORTANCE = [
  { value: 1, label: 'A little' },
  { value: 2, label: 'Somewhat' },
  { value: 3, label: 'A lot' },
]

export default function QuestionsStep({ userId, onNext, onBack }) {
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: qs } = await supabase.from('questions').select('*').order('id')
      const { data: existing } = await supabase.from('answers')
        .select('question_id, answer, importance').eq('user_id', userId)
      const saved = {}
      for (const a of existing ?? []) saved[a.question_id] = { answer: a.answer, importance: a.importance }
      setQuestions(qs ?? [])
      setAnswers(saved)
    }
    load()
  }, [userId])

  const choose = (questionId, field, value) =>
    setAnswers((prev) => ({ ...prev, [questionId]: { importance: 2, ...prev[questionId], [field]: value } }))

  const answeredCount = questions.filter((q) => answers[q.id]?.answer !== undefined).length

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const left = questions.length - answeredCount
    if (left > 0) return setError(`Answer every question to continue (${left} left).`)
    setLoading(true)
    const rows = questions.map((q) => ({
      user_id: userId, question_id: q.id,
      answer: answers[q.id].answer, importance: answers[q.id].importance,
    }))
    const { error } = await supabase.from('answers').upsert(rows)
    setLoading(false)
    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <StepHeader title="What matters to you?"
        subtitle="We use these to find people who share your values. Your answers stay private; others only see the ones you have in common." />

      {/* Progress */}
      {questions.length > 0 && (
        <div>
          <div className="flex justify-between text-sm font-semibold">
            <span className="text-rose-800/70">{answeredCount} of {questions.length} answered</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-rose-100">
            <div className="h-2 rounded-full bg-marigold-400 transition-all"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
          </div>
        </div>
      )}

      {questions.map((q, qi) => {
        const a = answers[q.id]
        return (
          <fieldset key={q.id} className={`rounded-2xl border-2 p-5 ${a?.answer !== undefined ? 'border-rose-200 bg-white' : 'border-rose-100 bg-rose-50/50'}`}>
            <legend className="sr-only">{q.text}</legend>
            <p className="text-lg font-bold leading-snug">
              <span className="mr-2 text-rose-400">{qi + 1}.</span>{q.text}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {q.options.map((opt, oi) => (
                <Chip key={oi} small selected={a?.answer === oi} onClick={() => choose(q.id, 'answer', oi)}>{opt}</Chip>
              ))}
            </div>

            {a?.answer !== undefined && (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-rose-100 pt-4">
                <span className="text-sm font-semibold text-rose-800/70">How much does this matter to you?</span>
                <div className="inline-flex rounded-full bg-rose-50 p-1">
                  {IMPORTANCE.map((imp) => (
                    <button type="button" key={imp.value} aria-pressed={a.importance === imp.value}
                      onClick={() => choose(q.id, 'importance', imp.value)}
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${
                        a.importance === imp.value ? 'bg-rose-900 text-white' : 'text-rose-800/70 hover:text-rose-900'}`}>
                      {imp.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </fieldset>
        )
      })}

      <ErrorText>{error}</ErrorText>
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}