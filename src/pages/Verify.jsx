import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NavBar from '../components/NavBar'
import SelfieStep from '../components/onboarding/SelfieStep'

export default function Verify() {
  const { user } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-lg px-4 py-6">
        <div className="rounded-2xl bg-white p-6 shadow">
          <SelfieStep userId={user.id} onBack={null} onDone={() => navigate('/picks')} />
        </div>
      </main>
    </div>
  )
}