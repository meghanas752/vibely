import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, CalendarHeart, Flag, Lock, MoreVertical, Send, Sparkles, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { getAge } from '../lib/utils'
import ReportModal from '../components/ReportModal'
import DatePlanner from '../components/DatePlanner'
import DatePlanCard from '../components/DatePlanCard'

export default function Chat() {
  const { matchId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [match, setMatch] = useState(null)
  const [messages, setMessages] = useState([])
  const [photos, setPhotos] = useState([])
  const [reasons, setReasons] = useState([])
  const [plan, setPlan] = useState(null)
  const [myCheckin, setMyCheckin] = useState(null)
  const [planning, setPlanning] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const bottomRef = useRef(null)

  const loadMatch = useCallback(async () => {
    const { data } = await supabase.rpc('get_my_matches')
    const m = data?.find((x) => x.match_id === matchId)
    if (!m) return navigate('/matches')
    setMatch(m)

    const { data: rows } = await supabase.from('photos').select('path').eq('user_id', m.other_id).order('position')
    if (!rows || rows.length === 0) return setPhotos([])
    if (m.photos_unlocked) {
      const { data: signed } = await supabase.storage.from('photos').createSignedUrls(rows.map((r) => r.path), 3600)
      setPhotos((signed ?? []).map((s) => ({ url: s.signedUrl, blurred: false })))
    } else {
      setPhotos([{ url: supabase.storage.from('previews').getPublicUrl(rows[0].path).data.publicUrl, blurred: true }])
    }
  }, [matchId, navigate])

  // The current open (or confirmed) date plan, plus my check-in
  const loadPlan = useCallback(async () => {
    const { data: p } = await supabase.from('date_plans').select('*').eq('match_id', matchId)
      .in('status', ['proposed', 'accepted']).order('created_at', { ascending: false }).limit(1).maybeSingle()
    setPlan(p ?? null)
    if (p) {
      const { data: c } = await supabase.from('date_checkins').select('rating')
        .eq('date_plan_id', p.id).eq('user_id', user.id).maybeSingle()
      setMyCheckin(c?.rating ?? null)
    } else {
      setMyCheckin(null)
    }
  }, [matchId, user.id])

  const markAsRead = useCallback(async () => {
    await supabase.from('messages').update({ read_at: new Date().toISOString() })
      .eq('match_id', matchId).neq('sender_id', user.id).is('read_at', null)
  }, [matchId, user.id])

  useEffect(() => {
    loadMatch()
    loadPlan()
    supabase.from('messages').select('*').eq('match_id', matchId).order('created_at')
      .then(({ data }) => { setMessages(data ?? []); markAsRead() })

    const channel = supabase
      .channel(`chat-${matchId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages((prev) => (prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]))
            if (payload.new.sender_id !== user.id) markAsRead()
            loadMatch()
            loadPlan()   // date plans post a chat message, so refresh the plan too
          } else if (payload.eventType === 'UPDATE') {
            setMessages((prev) => prev.map((m) => (m.id === payload.new.id ? payload.new : m)))
          }
        })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [matchId, user.id, loadMatch, loadPlan, markAsRead])

  useEffect(() => {
    if (match?.other_id) {
      supabase.rpc('get_match_reasons', { other_id: match.other_id }).then(({ data }) => setReasons(data ?? []))
    }
  }, [match?.other_id])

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
      .insert({ match_id: matchId, sender_id: user.id, content }).select().single()
    setSending(false)
    if (error) return setError(error.message)
    setText('')
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
    loadMatch()
  }

  async function closeChat() {
    if (!window.confirm("Close this conversation? We'll send a kind goodbye message, and you won't be able to chat again.")) return
    const { error } = await supabase.rpc('close_match', { p_match_id: matchId })
    if (error) return setError(error.message)
    navigate('/matches')
  }

  async function blockUser() {
    if (!window.confirm(`Block ${match.other_name}? You won't see each other again and this chat will be closed.`)) return
    const { error } = await supabase.rpc('block_user', { target_id: match.other_id })
    if (error) return setError(error.message)
    navigate('/matches')
  }

  if (!match) return <div className="flex h-screen items-center justify-center text-rose-800/60">Loading chat…</div>

  const isClosed = match.status === 'closed'
  const isEmpty = messages.length === 0
  const mustWait = isEmpty && match.first_move === 'them'
  const canType = !isClosed && !mustWait
  const lastMine = [...messages].reverse().find((m) => m.sender_id === user.id)
  const planDone = plan?.status === 'accepted' && new Date(plan.plan_time) < new Date() && myCheckin
  const canPlan = !isClosed && match.photos_unlocked && (!plan || planDone)

  return (
    <div className="flex h-[100dvh] flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-rose-100 bg-white px-3 py-3">
        <Link to="/matches" aria-label="Back to matches" className="rounded-full p-2 text-rose-800 hover:bg-rose-50">
          <ArrowLeft size={22} />
        </Link>
        <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-full bg-rose-200">
          {photos[0] && <img src={photos[0].url} alt="" className={`h-full w-full object-cover ${photos[0].blurred ? 'scale-125 blur-md' : ''}`} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold leading-tight">{match.other_name}, {getAge(match.other_dob)}</p>
          <p className="flex items-center gap-1 text-xs text-rose-800/60">
            {isClosed ? 'Conversation closed' : match.photos_unlocked ? 'Photos unlocked' : <><Lock size={11} /> Photos unlock when you both reply</>}
          </p>
        </div>
        <div className="relative">
          <button onClick={() => setMenuOpen(!menuOpen)} aria-label="More options" className="rounded-full p-2 text-rose-800 hover:bg-rose-50">
            <MoreVertical size={22} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 z-10 mt-2 w-52 overflow-hidden rounded-2xl border border-rose-100 bg-white py-1 shadow-xl shadow-rose-900/10">
              {canPlan && (
                <button onClick={() => { setMenuOpen(false); setPlanning(true) }} className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-rose-50">
                  <CalendarHeart size={18} /> Plan a date
                </button>
              )}
              {!isClosed && (
                <button onClick={() => { setMenuOpen(false); closeChat() }} className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-rose-50">
                  <X size={18} /> Close kindly
                </button>
              )}
              <button onClick={() => { setMenuOpen(false); setReporting(true) }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-red-600 hover:bg-rose-50">
                <Flag size={18} /> Report
              </button>
              <button onClick={() => { setMenuOpen(false); blockUser() }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-red-600 hover:bg-rose-50">
                <Ban size={18} /> Block
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Unlocked photos */}
      {match.photos_unlocked && photos.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-b border-rose-100 bg-white px-4 py-3">
          {photos.map((p) => <img key={p.url} src={p.url} alt="" className="h-24 w-24 flex-shrink-0 rounded-2xl object-cover" />)}
        </div>
      )}

      {/* Date plan, pinned */}
      {plan && (
        <div className="border-b border-rose-100 bg-white px-4 py-3">
          <DatePlanCard plan={plan} myCheckin={myCheckin} match={match} myId={user.id}
            onChange={() => { loadPlan(); loadMatch() }} />
        </div>
      )}

      {/* Messages */}
      <main className="flex-1 space-y-2 overflow-y-auto px-4 py-5">
        {isEmpty && (
          <div className="card mx-auto max-w-md p-6 text-center">
            <p className="text-2xl font-extrabold tracking-tight">You matched with {match.other_name}</p>
            <p className="mt-1 text-rose-800/70">
              {match.first_move === 'me' ? 'You make the first move.'
                : match.first_move === 'them' ? 'She makes the first move here. Her message will appear below.'
                : 'Say hi to get things started.'}
            </p>
            {reasons.length > 0 && (
              <div className="mt-5 text-left">
                <p className="flex items-center gap-1.5 text-sm font-bold text-rose-700"><Sparkles size={15} /> Things you have in common</p>
                <div className="mt-2 space-y-2">
                  {reasons.map((r) => (
                    <button key={r.question} type="button" disabled={!canType}
                      onClick={() => setText(`We both said "${r.shared_answer}" for "${r.question}" 😄 `)}
                      className="w-full rounded-2xl bg-rose-50 px-4 py-3 text-left text-sm hover:bg-rose-100 disabled:hover:bg-rose-50">
                      {r.question} <b>{r.shared_answer}</b>
                    </button>
                  ))}
                </div>
                {canType && <p className="mt-2 text-xs text-rose-800/50">Tap one to use it as your opener.</p>}
              </div>
            )}
          </div>
        )}

        {messages.map((m) => {
          const mine = m.sender_id === user.id
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[78%] px-4 py-2.5 ${mine
                ? 'rounded-3xl rounded-br-lg bg-rose-600 text-white'
                : 'rounded-3xl rounded-bl-lg bg-white text-rose-900 shadow-sm'}`}>
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
                <p className={`mt-1 text-[11px] ${mine ? 'text-white/70' : 'text-rose-800/50'}`}>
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
      <footer className="border-t border-rose-100 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error && <p className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {canPlan && (
          <button type="button" onClick={() => setPlanning(true)}
            className="mb-2 flex items-center gap-2 rounded-full bg-marigold-300 px-4 py-2 text-sm font-bold text-rose-900 hover:bg-marigold-400">
            <CalendarHeart size={16} /> Plan a date
          </button>
        )}
        {isClosed ? (
          <p className="py-2 text-center text-rose-800/60">This conversation has been closed.</p>
        ) : mustWait ? (
          <p className="py-2 text-center text-rose-800/60">Waiting for her to say hi.</p>
        ) : (
          <form onSubmit={send} className="flex items-center gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
              placeholder="Write a message" aria-label="Message" className="field flex-1 rounded-full py-2.5" />
            <button disabled={sending || !text.trim()} aria-label="Send"
              className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40">
              <Send size={20} />
            </button>
          </form>
        )}
      </footer>

      {planning && (
        <DatePlanner match={match} myId={user.id} onClose={() => setPlanning(false)}
          onPlanned={() => { setPlanning(false); loadPlan() }} />
      )}
      {reporting && (
        <ReportModal targetId={match.other_id} targetName={match.other_name}
          onClose={() => setReporting(false)} onDone={() => navigate('/matches')} />
      )}
    </div>
  )
}