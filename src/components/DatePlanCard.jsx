import { useState } from 'react'
import { CalendarHeart, Check, MapPin, Share2, ShieldAlert } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

export default function DatePlanCard({ plan, myCheckin, match, myId, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const when = new Date(plan.plan_time)
  const whenText = when.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  const iProposed = plan.proposed_by === myId
  const isPast = when.getTime() < Date.now()
  const placeText = plan.area ? `${plan.place}, ${plan.area}` : plan.place

  async function run(fn, args) {
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc(fn, args)
    setBusy(false)
    if (error) return setError(error.message)
    onChange()
  }

  const shareText =
    `Hi! I'm meeting ${match.other_name}, someone I matched with on Vibely, at ${placeText} on ${whenText}. ` +
    `I'll message you after. If you don't hear from me, please check on me.`
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`

  return (
    <div className="rounded-2xl bg-rose-50 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
          <CalendarHeart size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-rose-700">
            {plan.status === 'proposed'
              ? (iProposed ? 'You suggested a date' : `${match.other_name} suggested a date`)
              : isPast ? 'How did your date go?' : 'Date confirmed'}
          </p>
          <p className="font-bold leading-snug">{whenText}</p>
          <p className="flex items-center gap-1 text-sm text-rose-800/70"><MapPin size={13} /> {placeText}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {plan.status === 'proposed' && !iProposed && (
          <>
            <button disabled={busy} onClick={() => run('respond_date_plan', { p_plan_id: plan.id, p_accept: true })}
              className="btn-primary px-4 py-2 text-sm"><Check size={16} /> Accept</button>
            <button disabled={busy} onClick={() => run('respond_date_plan', { p_plan_id: plan.id, p_accept: false })}
              className="btn-secondary px-4 py-2 text-sm">Not this time</button>
          </>
        )}

        {plan.status === 'proposed' && iProposed && (
          <>
            <span className="self-center text-sm text-rose-800/70">Waiting for {match.other_name} to respond.</span>
            <button disabled={busy} onClick={() => run('cancel_date_plan', { p_plan_id: plan.id })}
              className="ml-auto text-sm font-semibold text-rose-700 underline">Cancel</button>
          </>
        )}

        {plan.status === 'accepted' && !isPast && (
          <>
            <a href={shareUrl} target="_blank" rel="noreferrer" className="btn-primary px-4 py-2 text-sm">
              <Share2 size={16} /> Share plan with a friend
            </a>
            <button disabled={busy} onClick={() => run('cancel_date_plan', { p_plan_id: plan.id })}
              className="btn-secondary px-4 py-2 text-sm">Cancel date</button>
          </>
        )}

        {plan.status === 'accepted' && isPast && !myCheckin && (
          <>
            <button disabled={busy} onClick={() => run('date_checkin', { p_plan_id: plan.id, p_rating: 'great' })}
              className="btn-primary px-4 py-2 text-sm">😊 Went well</button>
            <button disabled={busy} onClick={() => run('date_checkin', { p_plan_id: plan.id, p_rating: 'okay' })}
              className="btn-secondary px-4 py-2 text-sm">🙂 It was okay</button>
            <button disabled={busy}
              onClick={() => window.confirm('We’ll report and block them, and our safety team will review. Continue?')
                && run('date_checkin', { p_plan_id: plan.id, p_rating: 'unsafe' })}
              className="flex items-center gap-1.5 rounded-full border-2 border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700">
              <ShieldAlert size={16} /> I felt unsafe
            </button>
          </>
        )}

        {plan.status === 'accepted' && isPast && myCheckin && (
          <p className="text-sm text-rose-800/80">
            {myCheckin === 'unsafe'
              ? 'Thank you for telling us. We’ve blocked them and our safety team will review. If you’re in danger, call 112.'
              : 'Thanks for checking in. You can plan another date any time.'}
          </p>
        )}
      </div>

      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  )
}