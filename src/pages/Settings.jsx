import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BadgeCheck, ChevronRight, Crown, FileText, Heart, LogOut, MapPin,
  MessagesSquare, Pencil, ShieldCheck, Sparkles, Trash2, Users,
} from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { getAge } from '../lib/utils'
import NavBar from '../components/NavBar'
import AdminAccount from '../components/AdminAccount'

function MenuItem({ to, onClick, icon: Icon, label, hint }) {
  const content = (
    <>
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
        <Icon size={20} />
      </span>
      <span className="flex-1 text-left">
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-rose-800/60">{hint}</span>}
      </span>
      <ChevronRight size={20} className="text-rose-800/40" />
    </>
  )
  const className = 'flex w-full items-center gap-4 px-5 py-4 hover:bg-rose-50'
  return to
    ? <Link to={to} className={className}>{content}</Link>
    : <button onClick={onClick} className={className}>{content}</button>
}

function Stat({ icon: Icon, value, label }) {
  return (
    <div className="rounded-2xl bg-rose-50 p-4">
      <Icon size={20} className="text-rose-600" />
      <p className="mt-2 text-3xl font-extrabold tracking-tight">{value}</p>
      <p className="text-sm text-rose-800/70">{label}</p>
    </div>
  )
}

export default function Settings() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [photoUrl, setPhotoUrl] = useState(null)
  const [stats, setStats] = useState({ matches: 0, open: 0, likes: 0 })
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const [{ data: p }, { data: photo }, { data: matches }, { data: likes }] = await Promise.all([
        supabase.from('profiles')
          .select('full_name, dob, area, city, is_premium, verification_status, is_admin')
          .eq('id', user.id).single(),
        supabase.from('photos').select('path').eq('user_id', user.id).order('position').limit(1).maybeSingle(),
        supabase.rpc('get_my_matches'),
        supabase.rpc('count_likes_received'),
      ])
      setProfile(p)

      if (photo?.path) {
        const { data: signed } = await supabase.storage.from('photos').createSignedUrl(photo.path, 3600)
        setPhotoUrl(signed?.signedUrl ?? null)
      }

      const list = matches ?? []
      setStats({
        matches: list.length,
        open: list.filter((m) => m.status === 'active' && m.message_count > 0).length,
        likes: likes ?? 0,
      })
    }
    load()
  }, [user.id])

  async function logout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  async function deleteAccount() {
    setDeleting(true)
    setError('')
    try {
      for (const bucket of ['photos', 'previews', 'selfies']) {
        const { data: files } = await supabase.storage.from(bucket).list(user.id)
        if (files && files.length > 0) {
          await supabase.storage.from(bucket).remove(files.map((f) => `${user.id}/${f.name}`))
        }
      }
      const { error } = await supabase.rpc('delete_my_account')
      if (error) throw error
      await supabase.auth.signOut()
      navigate('/')
    } catch (err) {
      setError(err.message)
      setDeleting(false)
    }
  }

  // Wait for the profile, so the dater page doesn't flash before the admin page
  if (!profile) {
    return (
      <div className="min-h-screen">
        <NavBar />
        <p className="mt-10 text-center text-rose-800/60">Loading…</p>
      </div>
    )
  }

  // Admins are moderators: they get a simple account page, not the dating profile
  if (profile.is_admin) return <AdminAccount name={profile.full_name} />

  const verified = profile.verification_status === 'verified'
  const place = [profile.area, profile.city].filter(Boolean).join(', ')

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-lg space-y-6 px-4 pb-10 pt-6 md:max-w-2xl">

        {/* Profile header */}
        <section className="card overflow-hidden">
          <div className="h-24 bg-rose-600" />
          <div className="px-6 pb-6">
            <div className="-mt-12 flex items-end justify-between gap-4">
              <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-white bg-rose-200">
                {photoUrl && <img src={photoUrl} alt="Your profile photo" className="h-full w-full object-cover" />}
              </div>
              <Link to="/onboarding" className="btn-secondary px-4 py-2 text-sm">
                <Pencil size={16} /> Edit profile
              </Link>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight">
              {profile.full_name}{profile.dob ? `, ${getAge(profile.dob)}` : ''}
            </h1>
            {place && <p className="mt-1 flex items-center gap-1 text-rose-800/70"><MapPin size={15} /> {place}</p>}
            <p className="mt-1 text-sm text-rose-800/60">{user.email}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {verified ? (
                <span className="flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-sm font-semibold text-rose-700">
                  <BadgeCheck size={16} /> Verified
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
                  {profile.verification_status === 'rejected' ? 'Verification rejected' : 'Verification under review'}
                </span>
              )}
              {profile.is_premium && (
                <span className="flex items-center gap-1 rounded-full bg-marigold-300 px-3 py-1 text-sm font-semibold text-rose-900">
                  <Crown size={16} /> Premium
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="card p-6">
          <h2 className="text-lg font-bold">Your Vibely</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Stat icon={Users} value={stats.matches} label="Matches" />
            <Stat icon={MessagesSquare} value={`${stats.open}/3`} label="Open chats" />
            <Stat icon={Heart} value={stats.likes} label="New likes" />
          </div>
        </section>

        {/* Premium */}
        {profile.is_premium ? (
          <section className="flex items-center gap-4 rounded-[1.75rem] bg-marigold-300 p-6 text-rose-900">
            <Crown size={32} className="flex-shrink-0" />
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">You’re Premium</h2>
              <p className="text-rose-900/80">Unlimited likes, and you can see everyone who liked you.</p>
            </div>
          </section>
        ) : (
          <Link to="/premium" className="flex items-center gap-4 rounded-[1.75rem] bg-rose-600 p-6 text-white hover:bg-rose-700">
            <Sparkles size={32} className="flex-shrink-0 text-marigold-300" />
            <div className="flex-1">
              <h2 className="text-xl font-extrabold tracking-tight">See who already likes you</h2>
              <p className="text-white/80">Premium adds unlimited likes and your likes list.</p>
            </div>
            <ChevronRight size={22} />
          </Link>
        )}

        {/* Menu */}
        <section>
          <h2 className="mb-2 px-1 text-sm font-bold text-rose-800/60">Account</h2>
          <div className="card divide-y divide-rose-100 overflow-hidden">
            <MenuItem to="/onboarding" icon={Pencil} label="Edit profile" hint="Photos, prompts, preferences and answers" />
            <MenuItem to="/premium" icon={Crown} label="Vibely Premium" hint={profile.is_premium ? 'Active' : 'Plans from ₹249'} />
            <MenuItem onClick={logout} icon={LogOut} label="Log out" />
          </div>
        </section>

        <section>
          <h2 className="mb-2 px-1 text-sm font-bold text-rose-800/60">Privacy and legal</h2>
          <div className="card divide-y divide-rose-100 overflow-hidden">
            <MenuItem to="/privacy" icon={ShieldCheck} label="Privacy Policy" hint="What we collect and who can see it" />
            <MenuItem to="/terms" icon={FileText} label="Terms and community guidelines" />
          </div>
          <p className="mt-3 px-1 text-sm text-rose-800/60">
            Your data is never sold or shown in ads. Your selfie and questionnaire answers are never shown to other users.
          </p>
        </section>

        {/* Danger zone */}
        <details className="rounded-[1.75rem] border-2 border-red-100 bg-white p-6">
          <summary className="flex cursor-pointer items-center gap-2 font-bold text-red-700">
            <Trash2 size={18} /> Delete account
          </summary>
          <div className="mt-4 space-y-3">
            <p className="text-rose-800/75">
              This permanently deletes your profile, photos, selfie, answers, matches and messages. It can’t be undone.
            </p>
            <label htmlFor="confirm-delete" className="label">Type DELETE to confirm</label>
            <input id="confirm-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
              className="field" autoComplete="off" />
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button onClick={deleteAccount} disabled={confirmText !== 'DELETE' || deleting}
              className="w-full rounded-full bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-40">
              {deleting ? 'Deleting your account…' : 'Delete my account permanently'}
            </button>
          </div>
        </details>
      </main>
    </div>
  )
}