import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { REPORT_REASONS } from '../lib/constants'

export default function ReportModal({ targetId, targetName, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!reason) return setError('Please choose a reason.')
    setSending(true)
    const { error } = await supabase.rpc('report_user', {
      target_id: targetId, p_reason: reason, p_details: details,
    })
    setSending(false)
    if (error) return setError(error.message)
    setDone(true)
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6">
        {done ? (
          <div className="text-center">
            <p className="text-4xl">🛡️</p>
            <h2 className="mt-2 text-lg font-semibold text-gray-800">Thank you for keeping Vibely safe</h2>
            <p className="mt-1 text-sm text-gray-600">
              We've blocked {targetName} for you, so you won't see each other again.
              Our safety team will review your report.
            </p>
            <button onClick={onDone} className="mt-4 w-full rounded-full bg-rose-600 py-2 font-semibold text-white">OK</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <h2 className="text-lg font-semibold text-gray-800">Report {targetName}</h2>
            <p className="text-sm text-gray-500">Your report is anonymous. They won't know it was you.</p>

            {REPORT_REASONS.map((r) => (
              <label key={r.value} className="flex items-center gap-2 text-sm text-gray-700">
                <input type="radio" name="reason" value={r.value}
                  checked={reason === r.value} onChange={() => setReason(r.value)} />
                {r.label}
              </label>
            ))}

            <textarea rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)}
              placeholder="Anything else we should know? (optional)"
              className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-rose-500" />

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="flex-1 rounded-full border py-2 text-gray-700">Cancel</button>
              <button disabled={sending}
                className="flex-1 rounded-full bg-red-600 py-2 font-semibold text-white disabled:opacity-50">
                {sending ? 'Sending...' : 'Report & block'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}