# Vibely 💗

**Find people who match your vibe.** Verified people. Real conversations. No endless swiping.

Vibely is a dating web app for young Indian professionals, built as an end-to-end product for the eLitmus "Reinvent the Dating App" assignment. It is designed around eLitmus's biggest advantage: a large base of real, identifiable graduates from the 2020–2023 batches.

🔗 **Live app:** https://vibely-rouge-five.vercel.app/
📂 **Repository:** https://github.com/meghanas752/vibely

---

## Demo accounts

All passwords: `Demo@1234`

| Account | Email | What to try |
|---|---|---|
| Evaluator (woman) | `evaluator.her@vibely.test` | Daily picks, an existing match + chat with Dev (photos unlocked), 3 people already liked you |
| Evaluator (man) | `evaluator.him@vibely.test` | Same, and see the women-first rule from the other side |
| Admin | `admin@vibely.test` | Admin dashboard: approve selfies, review reports and appeals |

You can also sign up with your own email (a verification code is sent). Choose **Bengaluru** to see the demo profiles.
Premium checkout is in **demo mode**: no real money is charged.

---

## The problem

From user reviews of Tinder and other dating apps, the most common complaints were:

- Fake profiles and bots
- Poor matchmaking and repeated profiles
- Shallow, photo-only judging and swipe fatigue
- Ghosting
- Expensive premium plans that paywall basic features
- Being locked out with no explanation, poor support
- Accounts that are hard to delete

## How Vibely is different

| Problem | Vibely's answer |
|---|---|
| Fake profiles | Email verification code + live selfie with a ✌️ gesture, reviewed by an admin. **Only verified users appear in others' picks.** |
| Endless swiping | **5 curated Daily Picks** (10 with Premium) |
| Poor matching | **Compatibility score**: 60% questionnaire (weighted by how much each question matters to both people), 25% intent, 15% interests. Questions designed for Indian users (family's role, food habits, relocating). |
| "Why am I seeing this person?" | **"✨ Why you vibe"** card showing shared answers and interests |
| Photo-only judging | Others only receive a **16-pixel blurred preview**. Real photos unlock after **both people reply**, enforced by storage permissions, not CSS. |
| Women get spammed | **Women-first**: in a man–woman match, she sends the first message |
| Ghosting | **Max 3 open conversations** + one-tap **polite close** that sends a kind goodbye |
| Paywalls | Chat, read receipts, verification and all safety tools are **always free** |
| Unfair bans | Users see **why** they were restricted and can **appeal** to a human |
| Hard to delete | **One-click account deletion** that erases all data (DPDP Act) |

---

## Features

**Users**
- Sign up with email verification code, login, forgot password
- 6-step onboarding: basics, intent and interests, photos, prompts, compatibility questionnaire, selfie
- Daily Picks with vibe %, "Why you vibe", like / pass, instant match popup
- Matches page and real-time chat with read receipts and conversation starters
- Report (auto-blocks), block, close chat
- Premium: 10 picks a day, see who liked you
- Settings: edit profile, delete account, privacy policy, terms

**Admins**
- Selfie verification queue (selfie next to profile photos)
- Reports review: dismiss, flag (hide) or ban
- Appeals: restore account or reject

**Automatic**
- Profiles reported by 3 different users (or once as underage) are hidden until reviewed
- Matches are created by the database when two people like each other
- Photo access is revoked when a chat is closed or a user is blocked

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), React Router, Tailwind CSS |
| Backend | Supabase: PostgreSQL, Auth, Realtime, Storage |
| Business logic | PostgreSQL functions and triggers (matching, chat rules, moderation) |
| Security | Row Level Security + column-level permissions + storage policies |
| Email | Custom SMTP |
| Hosting | Vercel (frontend), Supabase cloud (backend) |

## Architecture

```
Browser (React SPA on Vercel)
   │  supabase-js (user's JWT on every request)
   ▼
Supabase
   ├── Auth ........ sign-up, email codes, sessions
   ├── PostgreSQL .. tables + RLS policies
   │                 functions: get_daily_picks, compatibility_score, get_match_reasons,
   │                            get_my_matches, close_match, report_user, admin_* ...
   │                 triggers:  create profile on sign-up, create match on mutual like,
   │                            women-first + 3-chat limit on messages
   ├── Realtime .... live chat over WebSockets (respects RLS)
   └── Storage ..... photos (private), previews (public, 16px), selfies (private)
```

**Security principle:** the frontend key is public, so every rule is enforced in the database. Users cannot make themselves premium, verified or admin, cannot read other users' questionnaire answers, and cannot see real photos until unlocked, even when calling the API directly.

---

## Run it locally

### 1. Prerequisites
Node.js 20+, a free Supabase project, Git.

### 2. Install
```bash
git clone https://github.com/YOUR-USERNAME/vibely.git
cd vibely
npm install
```

### 3. Environment variables
Create `.env.local` in the project root:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

### 4. Database
In the Supabase SQL Editor, run the files in `supabase/` **in order**:
```
01_tables.sql            tables and constraints
02_functions.sql         sign-up trigger, is_admin()
03_security.sql          permissions and Row Level Security
04_seed.sql              questionnaire + realtime
05_storage.sql           storage buckets and policies
06_matching.sql          matching algorithm, daily picks, auto-match
07_chat.sql              chat rules, photo unlock, matches list
08_safety.sql            report, block, appeals, admin actions
09_demo_prep.sql         allow PNG previews (demo avatars)
10_premium_settings.sql  premium, likes received, account deletion
```

### 5. Auth settings (Supabase dashboard)
- Authentication → Sign In / Providers → Email: **Confirm email ON**
- Authentication → Emails → SMTP Settings: configure a custom SMTP sender
- Templates "Confirm signup" and "Reset Password": include `{{ .Token }}` so users get a code

### 6. Start
```bash
npm run dev
```

### 7. Demo data (optional)
Create `.env.seed.local` (git-ignored, **never commit it**):
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-secret-key
```
Then:
```bash
node --env-file=.env.seed.local scripts/seed-demo.mjs
```
This creates 24 demo profiles, the evaluator and admin accounts, a sample match and conversation, a pending verification and a sample report.

---

## Project structure
```
src/
  components/     NavBar, ProtectedRoute, ReportModal, onboarding steps
  context/        AuthContext (logged-in user)
  lib/            supabaseClient, constants, utils, image resizing
  pages/          Home, Signup, Login, ForgotPassword, Onboarding, Picks, Matches,
                  Chat, Likes, Premium, Settings, AccountStatus, Verify, Admin,
                  Privacy, Terms, NotFound
supabase/         SQL files (schema, security, functions)
scripts/          seed-demo.mjs
```

---

## Disclosures

- **AI assistance:** AI tools were used to help generate and explain code, as permitted by the assignment. Product decisions, testing and debugging were done by me.
- **Open-source libraries:** React, Vite, React Router, Tailwind CSS, supabase-js.
- **DiceBear** (open-source avatar library) is used for demo profile pictures, so no real people's photos are used for fake profiles.
- **Payments** are simulated in demo mode. Production design: an Edge Function creates a Razorpay order, and the payment signature is verified server-side before Premium is activated.
- No existing templates or projects were copied.

## Known limitations and next steps
- Real Razorpay payments + webhook, and premium expiry dates
- Automated face matching for verification (e.g. AWS Rekognition) with humans reviewing unclear cases
- Push/email notifications for new matches and messages
- Pre-computing daily picks with a scheduled job, plus indexes, for scale
- Curated offline meetups (treks, coffee, board-game nights) as a second revenue stream
- An error boundary for friendlier crash screens
