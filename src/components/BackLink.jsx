import { useLocation, useNavigate } from 'react-router-dom'

// Goes back to the previous page in the app.
// If the page was opened directly (no history), goes to the home page instead.
export default function BackLink() {
  const navigate = useNavigate()
  const location = useLocation()

  function goBack() {
    if (location.key !== 'default') navigate(-1)
    else navigate('/')
  }

  return (
    <button type="button" onClick={goBack}
      className="text-sm font-medium text-rose-600 hover:underline">
      ← Back
    </button>
  )
}