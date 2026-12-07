export default function StepButtons({ onBack, loading, nextLabel = 'Continue' }) {
  return (
    <div className="mt-10 flex gap-3">
      {onBack && <button type="button" onClick={onBack} className="btn-secondary flex-1">Back</button>}
      <button type="submit" disabled={loading} className="btn-primary flex-1">
        {loading ? 'Saving…' : nextLabel}
      </button>
    </div>
  )
}