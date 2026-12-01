// Back / Next buttons shared by every onboarding screen
export default function StepButtons({ onBack, loading, nextLabel = 'Next' }) {
  return (
    <div className="mt-6 flex gap-3">
      {onBack && (
        <button type="button" onClick={onBack}
          className="flex-1 rounded-full border border-gray-300 py-2 font-semibold text-gray-700">
          Back
        </button>
      )}
      <button type="submit" disabled={loading}
        className="flex-1 rounded-full bg-rose-600 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
        {loading ? 'Saving...' : nextLabel}
      </button>
    </div>
  )
}