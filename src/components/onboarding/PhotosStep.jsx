import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { resizeImage } from '../../lib/images'
import { MIN_PHOTOS, MAX_PHOTOS } from '../../lib/constants'
import StepButtons from './StepButtons'

export default function PhotosStep({ userId, onNext, onBack }) {
  const [photos, setPhotos] = useState([])      // [{ id, path, url }]
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  // Load my photos and get temporary viewing links (private bucket)
  const loadPhotos = useCallback(async () => {
    const { data: rows } = await supabase.from('photos')
      .select('id, path').eq('user_id', userId).order('position')
    if (!rows || rows.length === 0) return setPhotos([])

    const { data: signed } = await supabase.storage.from('photos')
      .createSignedUrls(rows.map((r) => r.path), 60 * 60)   // valid for 1 hour
    setPhotos(rows.map((r, i) => ({ ...r, url: signed?.[i]?.signedUrl })))
  }, [userId])

  useEffect(() => { loadPhotos() }, [loadPhotos])

  async function handleFile(e) {
    const file = e.target.files[0]
    e.target.value = ''                         // lets you pick the same file again
    if (!file) return
    setError('')
    if (!file.type.startsWith('image/')) return setError('Please choose an image file.')
    if (file.size > 10 * 1024 * 1024) return setError('Image is too large (max 10 MB).')
    if (photos.length >= MAX_PHOTOS) return setError(`You can add up to ${MAX_PHOTOS} photos.`)

    setUploading(true)
    try {
      const full = await resizeImage(file, 1080, 0.8)     // normal photo
      const preview = await resizeImage(file, 16, 0.6)    // tiny blurred preview
      const path = `${userId}/${Date.now()}.jpg`

      const up1 = await supabase.storage.from('photos').upload(path, full, { contentType: 'image/jpeg' })
      if (up1.error) throw up1.error
      const up2 = await supabase.storage.from('previews').upload(path, preview, { contentType: 'image/jpeg' })
      if (up2.error) throw up2.error

      const { error } = await supabase.from('photos')
        .insert({ user_id: userId, path, position: photos.length })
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
    if (photos.length < MIN_PHOTOS) return setError(`Please add at least ${MIN_PHOTOS} photos.`)
    onNext()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl font-semibold text-gray-800">Add your photos</h2>
      <p className="text-sm text-gray-600">
        🔒 Your photos stay private. Others first see a <b>blurred preview</b>, and your
        real photos unlock only after you both reply in a chat.
      </p>

      <div className="grid grid-cols-3 gap-3">
        {photos.map((p) => (
          <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl bg-gray-100">
            {p.url && <img src={p.url} alt="" className="h-full w-full object-cover" />}
            <button type="button" onClick={() => removePhoto(p)}
              className="absolute right-1 top-1 rounded-full bg-black/60 px-2 text-white">×</button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <label className="flex aspect-square cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-rose-300 text-rose-500">
            {uploading ? 'Uploading...' : '+ Add'}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden
              disabled={uploading} onChange={handleFile} />
          </label>
        )}
      </div>

      <p className="text-xs text-gray-500">{photos.length}/{MAX_PHOTOS} photos (minimum {MIN_PHOTOS})</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <StepButtons onBack={onBack} loading={uploading} />
    </form>
  )
}