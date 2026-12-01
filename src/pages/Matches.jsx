import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { getAge } from '../lib/utils'
import NavBar from '../components/NavBar'

function Avatar({ avatar }) {
  return (
    <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-full bg-rose-100">
      {avatar?.url && (
        <img src={avatar.url} alt=""
          className={`h-full w-full object-cover ${avatar.blurred ? 'scale-125 blur-md' : ''}`} />
      )}
    </div>
  )
}

function MatchRow({ match, avatar, subtitle }) {
  return (
    <Link to={`/chat/${match.match_id}`}
      className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm hover:bg-rose-50">
      <Avatar avatar={avatar} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-800">{match.other_name}, {getAge(match.other_dob)}</p>
        <p className="truncate text-sm text-gray-500">{subtitle}</p>
      </div>
      {match.unread_count > 0 && (
        <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
          {match.unread_count}
        </span>
      )}
    </Link>
  )
}

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [avatars, setAvatars] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data } = await supabase.rpc('get_my_matches')
      const list = data ?? []
      setMatches(list)

      // Profile pictures: real photo if unlocked, otherwise the blurred preview
      const ids = list.map((m) => m.other_id)
      if (ids.length > 0) {
        const { data: photos } = await supabase.from('photos')
          .select('user_id, path, position').in('user_id', ids).order('position')
        const result = {}
        for (const m of list) {
          const first = photos?.find((p) => p.user_id === m.other_id)
          if (!first) continue
          if (m.photos_unlocked) {
            const { data: signed } = await supabase.storage.from('photos').createSignedUrl(first.path, 3600)
            result[m.other_id] = { url: signed?.signedUrl, blurred: false }
          } else {
            result[m.other_id] = {
              url: supabase.storage.from('previews').getPublicUrl(first.path).data.publicUrl,
              blurred: true,
            }
          }
        }
        setAvatars(result)
      }
      setLoading(false)
    }
    load()
  }, [])

  const open = matches.filter((m) => m.status === 'active' && m.message_count > 0)
  const fresh = matches.filter((m) => m.status === 'active' && m.message_count === 0)
  const closed = matches.filter((m) => m.status === 'closed')

  const firstMoveText = {
    me: 'You make the first move 💗',
    them: 'Waiting for her to say hi',
    anyone: 'Say hi 👋',
  }

  return (
    <div className="min-h-screen bg-rose-50">
      <NavBar />
      <main className="mx-auto max-w-lg space-y-6 px-4 py-6">
        {loading ? (
          <p className="text-center text-gray-500">Loading your matches...</p>
        ) : matches.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow">
            <p className="text-4xl">💞</p>
            <h2 className="mt-2 text-xl font-semibold text-gray-800">No matches yet</h2>
            <p className="mt-1 text-gray-600">Like someone in your daily picks. If they like you back, they'll appear here.</p>
            <Link to="/picks" className="mt-4 inline-block font-semibold text-rose-600">Go to today's picks →</Link>
          </div>
        ) : (
          <>
            <section>
              <h2 className="mb-2 font-semibold text-gray-700">
                Conversations <span className="text-sm text-gray-500">({open.length}/3 open)</span>
              </h2>
              {open.length === 0
                ? <p className="text-sm text-gray-500">No open conversations yet.</p>
                : <div className="space-y-2">
                    {open.map((m) => (
                      <MatchRow key={m.match_id} match={m} avatar={avatars[m.other_id]} subtitle={m.last_message} />
                    ))}
                  </div>}
            </section>

            {fresh.length > 0 && (
              <section>
                <h2 className="mb-2 font-semibold text-gray-700">New matches</h2>
                <div className="space-y-2">
                  {fresh.map((m) => (
                    <MatchRow key={m.match_id} match={m} avatar={avatars[m.other_id]}
                      subtitle={firstMoveText[m.first_move]} />
                  ))}
                </div>
              </section>
            )}

            {closed.length > 0 && (
              <section>
                <h2 className="mb-2 font-semibold text-gray-400">Closed</h2>
                <div className="space-y-2 opacity-60">
                  {closed.map((m) => (
                    <MatchRow key={m.match_id} match={m} avatar={avatars[m.other_id]} subtitle="Conversation closed" />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}