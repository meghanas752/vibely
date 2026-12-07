import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Camera, RotateCcw, Sun, Upload } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { resizeImage } from '../../lib/images'
import StepButtons from './StepButtons'
import { ErrorText, StepHeader } from './ui'
import PoseChallenge from './PoseChallenge'

export default function SelfieStep({ userId, onBack, onDone }) {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [cameraOn, setCameraOn] = useState(false)
  const [hasSelfie, setHasSelfie] = useState(false)
  const [wantsNew, setWantsNew] = useState(false) // already has a selfie but chose to take a new one
  const [pose, setPose] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const videoRef = useRef(null)
  const streamRef = useRef(null)

  // Show the pose + camera only when a new selfie is actually needed
  const needsSelfie = !hasSelfie || wantsNew

  // Already verified or already submitted? Editing the profile doesn't need a new selfie
  useEffect(() => {
    supabase.from('profiles').select('selfie_path, verification_status').eq('id', userId).single()
      .then(({ data }) => setHasSelfie(!!data?.selfie_path || data?.verification_status === 'verified'))
  }, [userId])

  async function startCamera() {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      streamRef.current = stream
      setCameraOn(true)
    } catch {
      setError('We couldn’t open your camera. Allow camera access in your browser, or upload a photo instead.')
    }
  }

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current
  }, [cameraOn])

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), [])

  function takePhoto() {
    const video = videoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      setFile(blob)
      setPreviewUrl(URL.createObjectURL(blob))
      stopCamera()
    }, 'image/jpeg', 0.9)
  }

  function handleFile(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) return setError('Choose an image file.')
    setError('')
    setFile(f)
    setPreviewUrl(URL.createObjectURL(f))
  }

  function retake() {
    setFile(null)
    setPreviewUrl('')
    startCamera()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!file) {
      if (hasSelfie && !wantsNew) return onDone()   // keep the existing selfie
      return setError('Take or upload your verification selfie doing the pose shown.')
    }
    setLoading(true)
    try {
      const image = await resizeImage(file, 800, 0.8)
      const path = `${userId}/${Date.now()}.jpg`
      const { error: uploadError } = await supabase.storage.from('selfies').upload(path, image, { contentType: 'image/jpeg' })
      if (uploadError) throw uploadError
      const { error } = await supabase.from('profiles').update({ selfie_path: path, onboarding_complete: true }).eq('id', userId)
      if (error) throw error
      onDone()
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <StepHeader title="Get verified" subtitle="Verified profiles are the only ones shown to others. Your selfie is never shown to other users." />

      {!needsSelfie ? (
        // Already has a selfie: don't ask again (and don't assign a new pose)
        <div className="rounded-2xl bg-rose-50 p-4 text-rose-800">
          <p className="flex items-center gap-2">
            <BadgeCheck size={20} className="text-rose-600" /> You’ve already done this. Select Finish to save your changes.
          </p>
          <button type="button" onClick={() => setWantsNew(true)} className="btn-secondary mt-3">
            <Camera size={18} /> Take a new selfie
          </button>
          <p className="mt-2 text-sm text-rose-700">If you start a new one, you’ll need to submit it to finish.</p>
        </div>
      ) : (
        <>
          <PoseChallenge onPose={setPose} />

          <ul className="grid gap-3 sm:grid-cols-2">
            <li className="flex items-center gap-2 rounded-2xl bg-rose-50 p-3 text-sm font-semibold"><Sun size={18} className="text-marigold-500" /> Good light</li>
            <li className="flex items-center gap-2 rounded-2xl bg-rose-50 p-3 text-sm font-semibold"><Camera size={18} className="text-rose-600" /> Face clearly visible</li>
          </ul>

          {/* Camera / preview frame */}
          <div className="relative mx-auto flex aspect-[3/4] w-full max-w-xs items-center justify-center overflow-hidden rounded-[1.75rem] bg-rose-900">
            {cameraOn ? (
              <>
                <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
                {/* Face guide */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-10 bottom-20 rounded-[50%] border-4 border-dashed border-white/70" />
                {/* Pose reminder while the camera is on */}
                {pose && (
                  <div className="absolute inset-x-3 bottom-3 rounded-xl bg-black/55 px-3 py-2 text-center text-sm font-semibold text-white">
                    <span className="mr-1 text-lg" aria-hidden="true">{pose.emoji}</span>
                    {pose.gesture}, {pose.place}
                  </div>
                )}
              </>
            ) : previewUrl ? (
              <img src={previewUrl} alt="Your selfie" className="h-full w-full object-cover" />
            ) : (
              <div className="px-6 text-center text-white/70">
                <Camera size={40} className="mx-auto" />
                <p className="mt-3">Your selfie will appear here</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {cameraOn ? (
              <>
                <button type="button" onClick={takePhoto} className="btn-primary"><Camera size={18} /> Take photo</button>
                <button type="button" onClick={stopCamera} className="btn-secondary">Cancel</button>
              </>
            ) : previewUrl ? (
              <button type="button" onClick={retake} className="btn-secondary"><RotateCcw size={18} /> Retake</button>
            ) : (
              <>
                <button type="button" onClick={startCamera} disabled={!pose}
                  className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
                  <Camera size={18} /> Open camera
                </button>
                <label className={`btn-secondary ${pose ? 'cursor-pointer' : 'pointer-events-none opacity-50'}`}>
                  <Upload size={18} /> Upload a photo
                  <input type="file" accept="image/*" hidden disabled={!pose} onChange={handleFile} />
                </label>
              </>
            )}
          </div>
        </>
      )}

      <ErrorText>{error}</ErrorText>
      <StepButtons onBack={onBack} loading={loading} nextLabel="Finish" />
    </form>
  )
}