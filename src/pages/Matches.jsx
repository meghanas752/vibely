import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { HandHeart, HeartHandshake, Lock, MapPin, MessageCircleHeart } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { getAge, timeAgo } from '../lib/utils'
import NavBar from '../components/NavBar'

const MAX_OPEN = 3

const MOVE = {
  me: { label: 'Your move', className: 'bg-marigold-400 text-rose-900' },
  them: { label: 'Waiting for her', className: 'bg-white/85 text-rose-900' },
  anyone: { label: 'Say hi', className: 'bg-white/85 text-rose-900' },
}

// Three bars showing how many conversation slots are used
function ChatSlots({ used }) {
  return (
    <div className="flex gap-2" aria-hidden="true">
      {Array.from({ length: MAX_OPEN }).map((_, i) => (
        <span key={i} className={`h-3 w-12 rounded-full ${i < used ? 'bg-rose-600' : 'bg-rose-200'}`} />
      ))}
    </div>
  )
}

function Avatar({ avatar, unread = false }) {
  return (
    <div className="relative flex-shrink-0">
      <div className="h-14 w-14 overflow-hidden rounded-full bg-rose-200">
        {avatar?.url && (
          <img src={avatar.url} alt="" className={`h-full w-full object-cover ${avatar.blurred ? 'scale-125 blur-md' : ''}`} />
        )}
      </div>
      {unread && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-marigold-500" />}
    </div>
  )
}

export default function Matches() {
  const { user } = useAuth()
  const [matches, setMatches] = useState([])
  const [avatars, setAvatars] = useState({})
  const [places, setPlaces] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data } = await supabase.rpc('get_my_matches')
      const list = data ?? []
      setMatches(list)

      const ids = list.map((m) => m.other_id)
      if (ids.length > 0) {
        const [{ data: photos }, { data: profiles }] = await Promise.all([
          supabase.from('photos').select('user_id, path, position').in('user_id', ids).order('position'),
          supabase.from('profiles').select('id, area, city').in('id', ids),
        ])

        setPlaces(Object.fromEntries((profiles ?? []).map((p) => [p.id, [p.area, p.city].filter(Boolean).join(', ')])))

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
  const slotsLeft = Math.max(0, MAX_OPEN - open.length)

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-lg px-4 pb-10 pt-6 md:max-w-3xl">
        <h1 className="text-4xl font-extrabold tracking-tight">Matches</h1>

        {loading ? (
          <div className="mt-6 space-y-4 motion-safe:animate-pulse">
            <div className="h-28 rounded-[1.75rem] bg-white" />
            <div className="flex gap-4">
              {[1, 2, 3].map((i) => <div key={i} className="h-56 w-40 rounded-[1.5rem] bg-white" />)}
            </div>
          </div>
        ) : matches.length === 0 ? (
          <div className="card mt-6 p-10 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <HeartHandshake size={26} />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight">No matches yet</h2>
            <p className="mt-2 text-rose-800/70">Like someone in today’s picks. If they like you back, they’ll show up here.</p>
            <Link to="/picks" className="btn-primary mt-6">Open today’s picks</Link>
          </div>
        ) : (
          <>
            {/* Conversation slots */}
            <section className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">
                  {open.length} of {MAX_OPEN} conversations open
                </h2>
                <p className="mt-1 max-w-md text-rose-800/70">
                  {slotsLeft > 0
                    ? `You can start ${slotsLeft} more. Fewer chats means each one gets real attention.`
                    : 'All slots are in use. Close a conversation kindly to start a new one.'}
                </p>
              </div>
              <ChatSlots used={open.length} />
            </section>

            {/* New matches */}
            {fresh.length > 0 && (
              <section className="mt-8">
                <h2 className="text-xl font-extrabold tracking-tight">
                  New matches <span className="text-rose-800/50">({fresh.length})</span>
                </h2>
                <div className="mt-4 flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
                  {fresh.map((m) => {
                    const move = MOVE[m.first_move] ?? MOVE.anyone
                    const avatar = avatars[m.other_id]
                    return (
                      <Link key={m.match_id} to={`/chat/${m.match_id}`}
                        className="relative block h-60 w-44 flex-shrink-0 overflow-hidden rounded-[1.5rem] bg-rose-200 shadow-lg shadow-rose-900/10 md:w-auto">
                        {avatar?.url && (
                          <img src={avatar.url} alt=""
                            className={`h-full w-full object-cover ${avatar.blurred ? 'scale-110 blur-xl' : ''}`} />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-rose-900/90 via-rose-900/10 to-transparent" />
                        <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${move.className}`}>
                          {move.label}
                        </span>
                        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                          <p className="text-2xl font-extrabold tracking-tight">{m.other_name}, {getAge(m.other_dob)}</p>
                          {places[m.other_id] && (
                            <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-white/80">
                              <MapPin size={13} /> {places[m.other_id]}
                            </p>
                          )}
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            )}

            {/* Conversations */}
            <section className="mt-10">
              <h2 className="text-xl font-extrabold tracking-tight">Conversations</h2>
              {open.length === 0 ? (
                <div className="mt-4 rounded-[1.5rem] border-2 border-dashed border-rose-200 p-6 text-rose-800/70">
                  {fresh.length > 0
                    ? 'Pick someone above and say hi. Your shared answers make easy first messages.'
                    : 'Your conversations will appear here.'}
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-rose-100 overflow-hidden rounded-[1.5rem] bg-white shadow-lg shadow-rose-900/5">
                  {open.map((m) => (
                    <li key={m.match_id}>
                      <Link to={`/chat/${m.match_id}`} className="flex items-center gap-4 p-4 hover:bg-rose-50">
                        <Avatar avatar={avatars[m.other_id]} unread={m.unread_count > 0} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-lg font-bold">{m.other_name}, {getAge(m.other_dob)}</p>
                            <span className="flex-shrink-0 text-xs text-rose-800/50">{timeAgo(m.last_message_at)}</span>
                          </div>
                          <p className={`truncate ${m.unread_count > 0 ? 'font-semibold text-rose-900' : 'text-rose-800/60'}`}>
                            {m.last_sender_id === user.id ? 'You: ' : ''}{m.last_message}
                          </p>
                        </div>
                        {m.unread_count > 0 && (
                          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-600 px-2 text-xs font-bold text-white">
                            {m.unread_count}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Closed */}
            {closed.length > 0 && (
              <details className="mt-8">
                <summary className="cursor-pointer font-semibold text-rose-800/60">
                  Closed conversations ({closed.length})
                </summary>
                <ul className="mt-3 space-y-2 opacity-70">
                  {closed.map((m) => (
                    <li key={m.match_id}>
                      <Link to={`/chat/${m.match_id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3">
                        <Avatar avatar={avatars[m.other_id]} />
                        <span className="font-semibold">{m.other_name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {/* How chats work */}
            <section className="mt-12 border-t border-rose-100 pt-8">
              <h2 className="text-lg font-bold">How chats work on Vibely</h2>
              <ul className="mt-4 grid gap-5 sm:grid-cols-3">
                <li className="flex gap-3">
                  <MessageCircleHeart className="flex-shrink-0 text-rose-600" size={22} />
                  <p className="text-sm text-rose-800/75">In man–woman matches, she sends the first message.</p>
                </li>
                <li className="flex gap-3">
                  <Lock className="flex-shrink-0 text-rose-600" size={22} />
                  <p className="text-sm text-rose-800/75">Photos unlock once you’ve both replied.</p>
                </li>
                <li className="flex gap-3">
                  <HandHeart className="flex-shrink-0 text-rose-600" size={22} />
                  <p className="text-sm text-rose-800/75">Not feeling it? Close kindly and we send a polite goodbye.</p>
                </li>
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  )
}