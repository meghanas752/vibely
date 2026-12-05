import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { getAge } from '../lib/utils'
import ReportModal from '../components/ReportModal'

export default function Chat() {
  const { matchId } = useParams()          // the id from the URL /chat/:matchId
  const { user } = useAuth()
  const navigate = useNavigate()

  const [match, setMatch] = useState(null)
  const [messages, setMessages] = useState([])
  const [photos, setPhotos] = useState([])
  const [reasons, setReasons] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reporting, setReporting] = useState(false)

  // Load match info + photos (real if unlocked, blurred preview if not)
  const loadMatch = useCallback(async () => {
    const { data } = await supabase.rpc('get_my_matches')
    const m = data?.find((x) => x.match_id === matchId)
    if (!m) return navigate('/matches')
    setMatch(m)

    const { data: rows } = await supabase.from('photos')
      .select('path').eq('user_id', m.other_id).order('position')
    if (!rows || rows.length === 0) return setPhotos([])

    if (m.photos_unlocked) {
      const { data: signed } = await supabase.storage.from('photos')
        .createSignedUrls(rows.map((r) => r.path), 3600)
      setPhotos((signed ?? []).map((s) => ({ url: s.signedUrl, blurred: false })))
    } else {
      setPhotos([{
        url: supabase.storage.from('previews').getPublicUrl(rows[0].path).data.publicUrl,
        blurred: true,
      }])
    }
  }, [matchId, navigate])

  // Mark the other person's messages as read (powers the "Seen" receipts)
  const markAsRead = useCallback(async () => {
    await supabase.from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('match_id', matchId)
      .neq('sender_id', user.id)
      .is('read_at', null)
  }, [matchId, user.id])

  // Load messages + listen for new ones in real time
  useEffect(() => {
    loadMatch()

    supabase.from('messages').select('*').eq('match_id', matchId).order('created_at')
      .then(({ data }) => {
        setMessages(data ?? [])
        markAsRead()
      })

    const channel = supabase
      .channel(`chat-${matchId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages((prev) =>
              prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new])
            if (payload.new.sender_id !== user.id) markAsRead()
            loadMatch()   // photos may have just unlocked, or the chat may be closed
          } else if (payload.eventType === 'UPDATE') {
            setMessages((prev) => prev.map((m) => (m.id === payload.new.id ? payload.new : m)))
          }
        })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [matchId, user.id, loadMatch, markAsRead])

  // Conversation starters for an empty chat
  useEffect(() => {
    if (match?.other_id) {
      supabase.rpc('get_match_reasons', { other_id: match.other_id })
        .then(({ data }) => setReasons(data ?? []))
    }
  }, [match?.other_id])

  // Always scroll to the newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function send(e) {
    e.preventDefault()
    const content = text.trim()
    if (!content || sending) return
    setSending(true)
    setError('')

    const { data, error } = await supabase.from('messages')
      .insert({ match_id: matchId, sender_id: user.id, content })
      .select().single()
    setSending(false)

    if (error) return setError(error.message)
    setText('')
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
    loadMatch()
  }

  async function closeChat() {
    const ok = window.confirm(
      "Close this conversation? We'll send a kind goodbye message, and you won't be able to chat again."
    )
    if (!ok) return
    const { error } = await supabase.rpc('close_match', { p_match_id: matchId })
    if (error) return setError(error.message)
    navigate('/matches')
  }

  if (!match) return <p className="mt-10 text-center text-gray-500">Loading chat...</p>

  const isClosed = match.status === 'closed'
  const isEmpty = messages.length === 0
  const mustWait = isEmpty && match.first_move === 'them'
  const lastMine = [...messages].reverse().find((m) => m.sender_id === user.id)

  return (
    <div className="flex h-screen flex-col bg-rose-50">
      {/* Header */}
      <header className="flex items-center gap-3 border-b bg-white px-4 py-3">
        <Link to="/matches" className="text-xl text-gray-500">←</Link>
        <div className="h-10 w-10 overflow-hidden rounded-full bg-rose-100">
          {photos[0] && (
            <img src={photos[0].url} alt=""
              className={`h-full w-full object-cover ${photos[0].blurred ? 'scale-125 blur-md' : ''}`} />
          )}
        </div>
        <p className="flex-1 font-semibold text-gray-800">
          {match.other_name}, {getAge(match.other_dob)}
        </p>
        {!isClosed && (
          <button onClick={closeChat} className="text-sm text-gray-500 hover:text-rose-600">Close chat</button>
        )}
      </header>

      {/* Photos strip */}
      <div className="border-b bg-white px-4 py-2">
        {match.photos_unlocked ? (
          <div className="flex gap-2 overflow-x-auto">
            {photos.map((p) => (
              <img key={p.url} src={p.url} alt="" className="h-24 w-24 flex-shrink-0 rounded-lg object-cover" />
            ))}
          </div>
        ) : (
          <p className="text-center text-xs text-gray-500">🔒 Photos unlock when you both reply</p>
        )}
      </div>

      {/* Messages */}
      <main className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {isEmpty && (
          <div className="rounded-xl bg-white p-4 text-sm text-gray-700 shadow-sm">
            <p className="font-semibold text-rose-700">
              {match.first_move === 'me' ? 'You make the first move 💗'
                : match.first_move === 'them' ? 'She makes the first move here 💗 You\'ll see her message here.'
                : 'Say hi 👋'}
            </p>
            {reasons.length > 0 && (
              <>
                <p className="mt-2 text-gray-500">Conversation starters, things you have in common:</p>
                <ul className="mt-1 space-y-1">
                  {reasons.map((r) => (
                    <li key={r.question}>• {r.question} You both said <b>{r.shared_answer}</b></li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {messages.map((m) => {
          const mine = m.sender_id === user.id
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                mine ? 'bg-rose-600 text-white' : 'bg-white text-gray-800 shadow-sm'}`}>
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
                <p className={`mt-1 text-[10px] ${mine ? 'text-rose-100' : 'text-gray-400'}`}>
                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {mine && m.id === lastMine?.id && m.read_at && ' · Seen'}
                </p>
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </main>

      {/* Input */}
      <footer className="border-t bg-white px-4 py-3">
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        {isClosed ? (
          <p className="text-center text-sm text-gray-500">This conversation has been closed.</p>
        ) : mustWait ? (
          <p className="text-center text-sm text-gray-500">Waiting for her to say hi 💗</p>
        ) : (
          <form onSubmit={send} className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
              placeholder="Type a message..."
              className="flex-1 rounded-full border px-4 py-2 focus:outline-rose-500" />
            <button disabled={sending || !text.trim()}
              className="rounded-full bg-rose-600 px-5 py-2 font-semibold text-white disabled:opacity-50">
              Send
            </button>
          </form>
        )}
      </footer>
    </div>
  )
}