import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'

const MAX_REROLLS = 1

export default function PoseChallenge({ onPose }) {
  const [pose, setPose] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rerollsLeft, setRerollsLeft] = useState(MAX_REROLLS)
  const started = useRef(false)

  async function fetchPose() {
    setLoading(true)
    setError('')
    onPose?.(null) // block the camera button while loading
    const { data, error } = await supabase.rpc('assign_selfie_pose')
    if (error) {
      setError('Could not load your pose. Please try again.')
    } else {
      setPose(data)
      onPose?.(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    // StrictMode runs effects twice in dev; only ask the server once
    if (started.current) return
    started.current = true
    fetchPose()
  }, [])

  function handleReroll() {
    if (rerollsLeft <= 0) return
    setRerollsLeft((n) => n - 1)
    fetchPose()
  }

  if (loading) {
    return <div className="card p-4 text-rose-700">Picking your pose…</div>
  }

  if (error) {
    return (
      <div className="card p-4">
        <p className="text-red-600">{error}</p>
        <button type="button" onClick={fetchPose} className="btn-secondary mt-3">
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border-2 border-marigold-400 bg-marigold-300/20 p-4">
      <div className="flex items-center gap-4">
        <span className="text-5xl leading-none" aria-hidden="true">{pose.emoji}</span>
        <div className="flex-1">
          <p className="text-sm text-rose-700">Copy this pose in your selfie</p>
          <p className="text-lg font-semibold text-rose-900">
            {pose.gesture}, {pose.place}
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm text-rose-700">
        Each person gets a random pose, so an old or borrowed photo can't pass verification.
      </p>
      {rerollsLeft > 0 && (
        <button
          type="button"
          onClick={handleReroll}
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 hover:text-rose-800"
        >
          <RefreshCw size={14} /> Can't do this one? Get a different pose
        </button>
      )}
    </div>
  )
}