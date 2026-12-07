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
import Logo from '../components/Logo'
const STEPS = ['Basics', 'About you', 'Photos', 'Prompts', 'Values', 'Verify']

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
    <div className="min-h-screen">
      <header className="border-b border-rose-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-4">
                    <Logo />
          <button onClick={logout} className="text-sm font-semibold text-rose-800/60 hover:text-rose-700">Log out</button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-8">
        {/* Step tracker */}
        <ol className="grid grid-cols-6 gap-2" aria-label="Setup progress">
          {STEPS.map((name, i) => (
            <li key={name} aria-current={i === step ? 'step' : undefined}>
              <div className={`h-2 rounded-full ${i <= step ? 'bg-rose-600' : 'bg-rose-200'}`} />
              <p className={`mt-2 hidden text-xs font-semibold sm:block ${i === step ? 'text-rose-700' : 'text-rose-800/40'}`}>
                {name}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm font-semibold text-rose-800/60 sm:hidden">Step {step + 1} of 6: {STEPS[step]}</p>

        <div className="card mt-8 p-6 md:p-10">
          {step === 0 && <BasicsStep {...props} onBack={null} />}
          {step === 1 && <AboutStep {...props} />}
          {step === 2 && <PhotosStep {...props} />}
          {step === 3 && <PromptsStep {...props} />}
          {step === 4 && <QuestionsStep {...props} />}
          {step === 5 && <SelfieStep {...props} onDone={() => navigate('/picks')} />}
        </div>
      </main>
    </div>
  )
}