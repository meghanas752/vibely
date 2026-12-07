import { useCallback, useEffect, useState } from 'react'
import { ImagePlus, Lock, X } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { resizeImage } from '../../lib/images'
import { MIN_PHOTOS, MAX_PHOTOS } from '../../lib/constants'
import StepButtons from './StepButtons'
import { ErrorText, StepHeader } from './ui'

export default function PhotosStep({ userId, onNext, onBack }) {
  const [photos, setPhotos] = useState([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const loadPhotos = useCallback(async () => {
    const { data: rows } = await supabase.from('photos').select('id, path').eq('user_id', userId).order('position')
    if (!rows || rows.length === 0) return setPhotos([])
    const { data: signed } = await supabase.storage.from('photos').createSignedUrls(rows.map((r) => r.path), 3600)
    setPhotos(rows.map((r, i) => ({ ...r, url: signed?.[i]?.signedUrl })))
  }, [userId])

  useEffect(() => { loadPhotos() }, [loadPhotos])

  async function handleFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setError('')
    if (!file.type.startsWith('image/')) return setError('Choose an image file (JPG, PNG or WebP).')
    if (file.size > 10 * 1024 * 1024) return setError('That image is over 10 MB. Choose a smaller one.')
    if (photos.length >= MAX_PHOTOS) return setError(`You can add up to ${MAX_PHOTOS} photos.`)

    setUploading(true)
    try {
      const full = await resizeImage(file, 1080, 0.8)
      const preview = await resizeImage(file, 16, 0.6)
      const path = `${userId}/${Date.now()}.jpg`
      const up1 = await supabase.storage.from('photos').upload(path, full, { contentType: 'image/jpeg' })
      if (up1.error) throw up1.error
      const up2 = await supabase.storage.from('previews').upload(path, preview, { contentType: 'image/jpeg' })
      if (up2.error) throw up2.error
      const { error } = await supabase.from('photos').insert({ user_id: userId, path, position: photos.length })
      if (error) throw error
      await loadPhotos()
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  async function removePhoto(photo) {
    await supabase.storage.from('photos').remove([photo.path])
    await supabase.storage.from('previews').remove([photo.path])
    await supabase.from('photos').delete().eq('id', photo.id)
    loadPhotos()
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (photos.length < MIN_PHOTOS) return setError(`Add at least ${MIN_PHOTOS} photos to continue.`)
    onNext()
  }

  const emptySlots = Math.max(0, MAX_PHOTOS - photos.length - 1)

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <StepHeader title="Add your photos" subtitle={`Add ${MIN_PHOTOS} to ${MAX_PHOTOS}. Clear photos of your face work best.`} />

      <div className="flex gap-3 rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">
        <Lock size={20} className="mt-0.5 flex-shrink-0 text-rose-600" />
        <p>Your photos stay private. Others see a heavily blurred version until you’ve both replied in a chat.</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {photos.map((p, i) => (
          <div key={p.id} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-rose-100">
            {p.url && <img src={p.url} alt={`Your photo ${i + 1}`} className="h-full w-full object-cover" />}
            {i === 0 && (
              <span className="absolute bottom-2 left-2 rounded-full bg-marigold-400 px-2 py-0.5 text-xs font-bold text-rose-900">Main</span>
            )}
            <button type="button" onClick={() => removePhoto(p)} aria-label={`Remove photo ${i + 1}`}
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-rose-900/70 text-white hover:bg-rose-900">
              <X size={16} />
            </button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-rose-300 bg-white text-rose-600 hover:bg-rose-50">
            <ImagePlus size={28} />
            <span className="text-sm font-semibold">{uploading ? 'Uploading…' : 'Add photo'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={uploading} onChange={handleFile} />
          </label>
        )}

        {Array.from({ length: emptySlots }).map((_, i) => (
          <div key={`empty-${i}`} className="aspect-[3/4] rounded-2xl border-2 border-dashed border-rose-100" aria-hidden="true" />
        ))}
      </div>

      <p className={`text-sm font-semibold ${photos.length >= MIN_PHOTOS ? 'text-rose-600' : 'text-rose-800/60'}`}>
        {photos.length} of {MAX_PHOTOS} added{photos.length < MIN_PHOTOS ? ` (at least ${MIN_PHOTOS} needed)` : ''}
      </p>

      <ErrorText>{error}</ErrorText>
      <StepButtons onBack={onBack} loading={uploading} />
    </form>
  )
}