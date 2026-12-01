import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import BasicsStep from '../components/onboarding/BasicsStep'
import AboutStep from '../components/onboarding/AboutStep'
import PhotosStep from '../components/onboarding/PhotosStep'
import PromptsStep from '../components/onboarding/PromptsStep'
import QuestionsStep from '../components/onboarding/QuestionsStep'
import SelfieStep from '../components/onboarding/SelfieStep'

const STEPS = ['Basics', 'About you', 'Photos', 'Prompts', 'Your values', 'Verify']

export default function Onboarding() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)

  const next = () => { setStep((s) => s + 1); window.scrollTo(0, 0) }
  const back = () => { setStep((s) => s - 1); window.scrollTo(0, 0) }

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  const props = { userId: user.id, onNext: next, onBack: back }

  return (
    <div className="min-h-screen bg-rose-50 px-4 py-8">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-rose-600">Vibely</h1>
          <button onClick={logout} className="text-sm text-gray-500">Log out</button>
        </div>

        {/* Progress bar */}
        <p className="mt-4 text-sm text-gray-600">
          Step {step + 1} of {STEPS.length}: <b>{STEPS[step]}</b>
        </p>
        <div className="mt-2 h-2 rounded-full bg-rose-100">
          <div className="h-2 rounded-full bg-rose-600 transition-all"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>

        <div className="mt-6 rounded-2xl bg-white p-6 shadow">
          {step === 0 && <BasicsStep {...props} onBack={null} />}
          {step === 1 && <AboutStep {...props} />}
          {step === 2 && <PhotosStep {...props} />}
          {step === 3 && <PromptsStep {...props} />}
          {step === 4 && <QuestionsStep {...props} />}
          {step === 5 && <SelfieStep {...props} onDone={() => navigate('/picks')} />}
        </div>
      </div>
    </div>
  )
}