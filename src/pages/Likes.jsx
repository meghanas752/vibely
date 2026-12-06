import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { getAge } from '../lib/utils'
import NavBar from '../components/NavBar'

export default function Likes() {
  const { user } = useAuth()
  const [count, setCount] = useState(0)
  const [isPremium, setIsPremium] = useState(false)
  const [people, setPeople] = useState([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data: c } = await supabase.rpc('count_likes_received')
    setCount(c ?? 0)

    const { data: me } = await supabase.from('profiles').select('is_premium').eq('id', user.id).single()
    setIsPremium(!!me?.is_premium)

    if (me?.is_premium) {
      const { data: rows, error } = await supabase.rpc('get_likes_received')
      if (error) { setError(error.message); setLoading(false); return }
      const ids = (rows ?? []).map((r) => r.user_id)
      if (ids.length > 0) {
        const [{ data: profiles }, { data: photos }] = await Promise.all([
          supabase.from('profiles').select('id, full_name, dob, area, city').in('id', ids),
          supabase.from('photos').select('user_id, path, position').in('user_id', ids).order('position'),
        ])
        setPeople(rows.map((r) => {
          const p = profiles?.find((x) => x.id === r.user_id)
          const photo = photos?.find((x) => x.user_id === r.user_id)
          return {
            ...p,
            score: r.score,
            previewUrl: photo ? supabase.storage.from('previews').getPublicUrl(photo.path).data.publicUrl : null,
          }
        }).filter((p) => p.id))
      } else {
        setPeople([])
      }
    }
    setLoading(false)
  }, [user.id])

  useEffect(() => { load() }, [load])

  async function respond(person, action) {
    setError('')
    const { error } = await supabase.from('actions').upsert({
      from_user: user.id, to_user: person.id, action, created_at: new Date().toISOString(),
    })
    if (error) return setError(error.message)
    setPeople((prev) => prev.filter((p) => p.id !== person.id))
    setCount((c) => c - 1)
    if (action === 'like') setNotice(`It's a match with ${person.full_name}! 🎉 Find them in Matches.`)
  }

  return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-6">
        <h1 className="text-xl font-bold text-gray-800">Liked you</h1>
        {notice && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="text-center text-gray-500">Loading...</p>
        ) : !isPremium ? (
          <div className="rounded-2xl bg-white p-6 text-center shadow">
            <p className="text-5xl">💌</p>
            <h2 className="mt-2 text-lg font-semibold text-gray-800">
              {count > 0 ? `${count} ${count === 1 ? 'person already likes' : 'people already like'} you` : 'No new likes yet'}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {count > 0
                ? 'Upgrade to Premium to see who they are and match instantly. Or keep using your daily picks; they may show up there too!'
                : 'Keep an eye on your daily picks. New people arrive every morning.'}
            </p>
            {count > 0 && (
              <Link to="/premium" className="mt-4 inline-block rounded-full bg-rose-600 px-6 py-2 font-semibold text-white">
                See who liked you ⭐
              </Link>
            )}
          </div>
        ) : people.length === 0 ? (
          <p className="text-center text-gray-500">No new likes right now. Check back later 💗</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {people.map((p) => (
              <div key={p.id} className="overflow-hidden rounded-2xl bg-white shadow">
                <div className="relative h-36 overflow-hidden bg-rose-100">
                  {p.previewUrl && <img src={p.previewUrl} alt="" className="h-full w-full scale-110 object-cover blur-xl" />}
                  <span className="absolute right-2 top-2 rounded-full bg-white px-2 text-xs font-bold text-rose-600">{p.score}%</span>
                </div>
                <div className="p-3">
                  <p className="font-semibold text-gray-800">{p.full_name}, {getAge(p.dob)}</p>
                  <p className="text-xs text-gray-500">{[p.area, p.city].filter(Boolean).join(', ')}</p>
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => respond(p, 'pass')} className="flex-1 rounded-full border py-1 text-sm">✕</button>
                    <button onClick={() => respond(p, 'like')} className="flex-1 rounded-full bg-rose-600 py-1 text-sm text-white">♥</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}