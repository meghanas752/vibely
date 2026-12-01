import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import StepButtons from './StepButtons'

const IMPORTANCE = [
  { value: 1, label: 'A little' },
  { value: 2, label: 'Somewhat' },
  { value: 3, label: 'A lot' },
]

export default function QuestionsStep({ userId, onNext, onBack }) {
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})   // { questionId: { answer, importance } }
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

  function choose(questionId, field, value) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { importance: 2, ...prev[questionId], [field]: value },
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const unanswered = questions.filter((q) => answers[q.id]?.answer === undefined)
    if (unanswered.length > 0) return setError(`Please answer all questions (${unanswered.length} left).`)

    setLoading(true)
    const rows = questions.map((q) => ({
      user_id: userId,
      question_id: q.id,
      answer: answers[q.id].answer,
      importance: answers[q.id].importance,
    }))
    const { error } = await supabase.from('answers').upsert(rows)
    setLoading(false)

    if (error) return setError(error.message)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-800">What matters to you?</h2>
        <p className="text-sm text-gray-600">
          We use these to find people who match your vibe. Your answers are private.
        </p>
      </div>

      {questions.map((q, qi) => (
        <div key={q.id} className="space-y-2 border-b border-gray-100 pb-4">
          <p className="font-medium text-gray-800">{qi + 1}. {q.text}</p>

          <div className="flex flex-wrap gap-2">
            {q.options.map((opt, oi) => (
              <button type="button" key={oi} onClick={() => choose(q.id, 'answer', oi)}
                className={`rounded-full border px-3 py-1 text-sm ${answers[q.id]?.answer === oi
                  ? 'border-rose-600 bg-rose-600 text-white' : 'border-gray-300 text-gray-700'}`}>
                {opt}
              </button>
            ))}
          </div>

          {answers[q.id]?.answer !== undefined && (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>How much does this matter?</span>
              {IMPORTANCE.map((imp) => (
                <button type="button" key={imp.value} onClick={() => choose(q.id, 'importance', imp.value)}
                  className={`rounded-full border px-2 py-0.5 ${answers[q.id]?.importance === imp.value
                    ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-300'}`}>
                  {imp.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <StepButtons onBack={onBack} loading={loading} />
    </form>
  )
}