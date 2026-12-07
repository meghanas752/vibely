import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { resizeImage } from '../../lib/images'
import StepButtons from './StepButtons'
import PoseChallenge from './PoseChallenge'

export default function SelfieStep({ userId, onBack, onDone }) {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [cameraOn, setCameraOn] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [hasSelfie, setHasSelfie] = useState(false)
  const [wantsNew, setWantsNew] = useState(false) // already has a selfie but chose to take a new one
  const [pose, setPose] = useState(null)
  const videoRef = useRef(null)    // the <video> element showing the camera
  const streamRef = useRef(null)   // the live camera stream

  // Show the pose + camera only when a new selfie is actually needed
  const needsSelfie = !hasSelfie || wantsNew

  // 1. Ask the browser for the camera
  async function startCamera() {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },   // front camera
        audio: false,
      })
      streamRef.current = stream
      setCameraOn(true)
    } catch {
      setError('Could not open the camera. Please allow camera access, or upload a photo instead.')
    }
  }

  // 2. Once the <video> is on screen, connect the camera stream to it
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [cameraOn])

  // 3. Turn the camera off (so the webcam light goes off)
  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  // Also turn the camera off if the user leaves this page
  useEffect(() => {
    return () => streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  // Already submitted a selfie earlier, or already verified (demo accounts)?
  useEffect(() => {
    supabase.from('profiles').select('selfie_path, verification_status').eq('id', userId).single()
      .then(({ data }) =>
        setHasSelfie(!!data?.selfie_path || data?.verification_status === 'verified'))
  }, [userId])

  // 4. Capture the current video frame as a photo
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

  // Fallback: upload a photo from the device
  function handleFile(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) return setError('Please choose an image file.')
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
      return setError('Please take or upload your verification selfie doing the pose shown.')
    }

    setLoading(true)
    try {
      const image = await resizeImage(file, 800, 0.8)
      const path = `${userId}/${Date.now()}.jpg`
      const { error: uploadError } = await supabase.storage.from('selfies')
        .upload(path, image, { contentType: 'image/jpeg' })
      if (uploadError) throw uploadError

      const { error } = await supabase.from('profiles')
        .update({ selfie_path: path, onboarding_complete: true })
        .eq('id', userId)
      if (error) throw error

      onDone()
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl font-semibold text-gray-800">Get verified ✅</h2>

      {!needsSelfie ? (
        // Already has a selfie: don't ask again (and don't assign a new pose)
        <div className="card p-4">
          <p className="font-medium text-rose-900">Your verification selfie is already submitted.</p>
          <p className="mt-1 text-sm text-rose-700">
            You can continue, or take a new one. A new selfie must be submitted once you start.
          </p>
          <button type="button" onClick={() => setWantsNew(true)} className="btn-secondary mt-3">
            Take a new selfie
          </button>
        </div>
      ) : (
        <>
          <PoseChallenge onPose={setPose} />

          <div className="flex h-64 items-center justify-center overflow-hidden rounded-xl bg-gray-100">
            {cameraOn ? (
              <video ref={videoRef} autoPlay playsInline muted
                className="h-full w-full -scale-x-100 object-cover" />
            ) : previewUrl ? (
              <img src={previewUrl} alt="Selfie preview" className="h-full w-full object-cover" />
            ) : (
              <p className="text-gray-400">📷 No selfie yet</p>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {cameraOn ? (
              <>
                <button type="button" onClick={takePhoto}
                  className="rounded-full bg-rose-600 px-5 py-2 font-semibold text-white">📸 Take photo</button>
                <button type="button" onClick={stopCamera}
                  className="rounded-full border px-5 py-2 text-gray-700">Cancel</button>
              </>
            ) : previewUrl ? (
              <button type="button" onClick={retake}
                className="rounded-full border border-rose-600 px-5 py-2 text-rose-600">Retake</button>
            ) : (
              <>
                <button type="button" onClick={startCamera} disabled={!pose}
                  className="rounded-full bg-rose-600 px-5 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                  Open camera
                </button>
                <label className={`rounded-full border px-5 py-2 text-gray-700 ${
                  pose ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
                  Upload a photo
                  <input type="file" accept="image/*" hidden disabled={!pose} onChange={handleFile} />
                </label>
              </>
            )}
          </div>
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <StepButtons onBack={onBack} loading={loading} nextLabel="Finish" />
    </form>
  )
}