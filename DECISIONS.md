# Vibely: Decision Log

Each important decision, why it was made, and what else was considered.

---

## Product

### 1. Target user: young Indian professionals (22–28), not "everyone"
- **Why:** eLitmus's 1M+ users from the 2020–2023 batches are exactly this group. Many have moved cities for their first job. A focused product beats a generic one.
- **Considered:** a general dating app. Rejected: no reason for users to switch from Tinder or Bumble.

### 2. Verified-only discovery
- **Why:** fake profiles were the #1 complaint in user reviews. Unverified users can browse but don't appear to others until an admin approves their selfie.
- **Considered:** verification as an optional badge (as most apps do). Rejected: it doesn't stop fakes from reaching people.

### 3. Selfie with a ✌️ gesture
- **Why:** proves the photo was taken live by the real person. A picture copied from Instagram won't have the gesture.
- **Next:** automated face matching at scale, with humans for unclear cases.

### 4. 5 Daily Picks instead of swiping
- **Why:** reduces swipe fatigue and makes each profile feel valuable. It also gives users a reason to return every day.
- **Considered:** unlimited swiping. Rejected: it optimises for time spent, not real connections.

### 5. Compatibility score with importance weights
- **Why:** not all differences matter equally. If someone marks "Do you want kids?" as "A lot", a mismatch there counts far more than weekend preferences.
- **Weights:** 60% questionnaire, 25% intent, 15% interests. Values and intent decide long-term compatibility more than hobbies.
- **India-specific questions:** family's role in decisions, food habits, willingness to relocate.

### 6. "Why you vibe" explanations
- **Why:** an algorithm users can understand builds trust, and the shared answers double as conversation starters.
- **Privacy:** only shared answers are revealed, and only for people in your picks or matches.

### 7. Photos unlock after both people reply
- **Why:** people connect on personality first (prompts, answers).
- **Implementation:** others only ever receive a 16-pixel preview. Real photos are in a private bucket and the storage policy checks the match on every request. CSS blur alone was rejected because it can be removed in dev tools.

### 8. Women-first messaging
- **Why:** in research, women reported being flooded with low-effort messages. This gives them control.
- **Scope:** only for man–woman matches. Same-gender and non-binary matches: either person can start.

### 9. Max 3 open conversations + polite close
- **Why:** ghosting happens when people juggle too many chats. The limit forces a choice, and closing sends a kind pre-written goodbye, so the other person gets closure.
- **Replies are never blocked:** only starting a 4th conversation is.

### 10. Transparent moderation with appeals
- **Why:** reviews complained about being locked out with no explanation. Restricted users see the reason and can appeal to a human.
- **Report = instant block:** the reporter is protected immediately.
- **Auto-hide after 3 distinct reporters:** one angry person can't get someone hidden alone.

### 11. Choose city and area instead of GPS
- **Why:** reviews complained about inaccurate location suggestions. Manual selection is accurate and more private.

---

## Business

### 12. Freemium: charge for convenience, never safety
- **Premium:** 10 picks a day, see who liked you.
- **Always free:** verification, chat, read receipts, report, block.
- **Why:** paywalling safety or basic communication damages trust, which is the product's core value.
- **Prices:** ₹249/month or ₹599 for 3 months: affordable on a fresher's salary, and the quarterly plan improves retention. eLitmus test-takers get a discount.

### 13. Demo checkout instead of live payments
- **Why:** time constraint. A real integration needs server-side order creation and signature verification.
- **Safety:** users can never set `is_premium` themselves (column-level permissions). The upgrade runs through a database function, where a payment webhook would plug in.

---

## Technical

### 14. React + Supabase
- **Why:** with a tight deadline, Supabase provided PostgreSQL, auth, realtime and storage, so time went into the product. It is still real SQL with real security rules.
- **Considered:** Node/Express + MongoDB (more boilerplate; free hosting sleeps), Firebase (NoSQL makes the matching filters awkward).

### 15. PostgreSQL (relational), not NoSQL
- **Why:** users, likes, matches and messages are naturally linked. Foreign keys, joins and constraints (18+, one match per pair) fit SQL well.

### 16. Business rules in the database
- **Why:** the frontend key is public, so anything enforced only in React can be bypassed. Matching, women-first, the chat limit, photo unlock and admin actions all live in functions, triggers and policies.

### 17. Two layers of security
- **GRANT/REVOKE:** which tables and columns a role can touch (e.g. users can't update `is_premium`).
- **Row Level Security:** which rows each user can see or change.
- **Storage policies:** each user's files live in a folder named with their user ID.

### 18. Matching inside a database function
- **Why:** questionnaire answers are private. The function reads them securely and returns only scores. The scoring function itself cannot be called directly, so it can't be used to probe someone's answers.

### 19. Picks generated once per day and saved
- **Why:** consistent results on refresh, and cheaper than recalculating.
- **At scale:** pre-compute overnight with a scheduled job and add indexes on city and gender.

### 20. Matches created by a trigger
- **Why:** users cannot create matches themselves. A match exists only when both people have liked each other: consent enforced by the database.

### 21. Images resized in the browser
- **Why:** phone photos are 3–8 MB. Resizing to 1080px makes uploads fast and cheap, and the same function creates the 16px preview.

### 22. Email + password login, with a code to verify the email
- **Why:** evaluators need user IDs and passwords. The code at sign-up still proves the email is real.
- **Forgot password and sign-up never reveal whether an email is registered** (prevents account enumeration).

### 23. Account deletion through cascading deletes
- **Why:** every table references the user with `on delete cascade`, so deleting the account erases everything. This supports the DPDP Act's right to erasure.

### 24. Demo data with illustrated avatars
- **Why:** using real people's photos for fake profiles would be unethical and is the very problem the app fights. DiceBear avatars are clearly drawings, and this is disclosed.

---

## What I'd do next
1. Real Razorpay payments with a webhook, and premium expiry
2. Automated face matching for verification
3. Notifications for matches and messages
4. Scheduled pick generation and indexes for scale
5. Paid curated offline meetups in Bengaluru
6. Expand city by city based on where eLitmus users are concentrated
