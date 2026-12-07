// scripts/seed-demo.mjs
// Creates demo profiles + evaluator accounts for Vibely.
// Run with: node --env-file=.env.seed.local scripts/seed-demo.mjs

import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.seed.local')
  process.exit(1)
}

// Admin client: bypasses RLS. ONLY for this local script, never in the app.
const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const PASSWORD = 'Demo@1234'
const CITY = 'Bengaluru'

// "Typical" answers to questions 1-10. Evaluators and fans use these, so they score high together.
const BASE_ANSWERS = [3, 0, 1, 0, 2, 1, 1, 1, 1, 0]

const AREAS = ['Koramangala', 'Indiranagar', 'HSR Layout', 'Whitefield', 'Jayanagar',
  'Marathahalli', 'Electronic City', 'BTM Layout', 'Hebbal', 'JP Nagar']
const INTENTS = ['serious', 'open', 'marriage', 'new_in_city']
const INTERESTS = ['Trekking', 'Coffee', 'Cooking', 'Reading', 'Music', 'Movies', 'Gaming',
  'Fitness', 'Travel', 'Photography', 'Dancing', 'Startups', 'Coding', 'Cricket',
  'Football', 'Art', 'Board games', 'Foodie', 'Yoga', 'Pets']
const EVALUATOR_INTERESTS = ['Coffee', 'Trekking', 'Reading', 'Music']

const PROMPT_BANK = {
  'A perfect Sunday for me is...': [
    'Filter coffee, a long walk in Cubbon Park and zero meetings',
    'Sleeping in, then a dosa hunt with friends',
    'A sunrise trek to Nandi Hills followed by a very long nap',
  ],
  'I geek out about...': [
    'Mechanical keyboards and clean code',
    'Cricket stats nobody asked for',
    'Space documentaries and black holes',
  ],
  'The way to win me over is...': [
    'Send me a good book recommendation',
    'Be kind to waiters and auto drivers',
    'Make me laugh with a terrible pun',
  ],
  'My friends would describe me as...': [
    'The planner of every group trip',
    'Calm in a crisis, chaotic in the kitchen',
    'The one who always knows a good café',
  ],
  'A green flag I look for is...': [
    'Someone who replies in full sentences',
    'Close to family but has their own opinions',
    'Curious about everything',
  ],
  'I recently moved to this city and...': [
    'still get lost between Koramangala blocks',
    'finally understand the traffic jokes',
    'am looking for people to explore it with',
  ],
}

const BIOS = [
  'Engineer by day, home cook by night. Looking for someone to share good food and better conversations with.',
  'Moved to Bengaluru for work, stayed for the weather and the cafés.',
  'Weekend trekker, weekday spreadsheet person. Big on honesty and bad puns.',
  'Bookworm, chai over coffee (fight me), and always planning the next trip.',
  'Trying to learn guitar for the third time. This time it will stick.',
]

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const pickMany = (arr, n) => [...arr].sort(() => Math.random() - 0.5).slice(0, n)

function dobForAge(age) {
  const d = new Date()
  d.setFullYear(d.getFullYear() - age)
  d.setMonth(d.getMonth() - 2)               // a couple of months past their birthday
  return d.toISOString().split('T')[0]
}

// Download an illustrated avatar (DiceBear, open-source). No real people's photos.
async function avatarPng(seed, size, background) {
  const res = await fetch(
    `https://api.dicebear.com/9.x/notionists/png?seed=${encodeURIComponent(seed)}&size=${size}&backgroundColor=${background}`
  )
  if (!res.ok) throw new Error(`Avatar download failed (${res.status})`)
  return Buffer.from(await res.arrayBuffer())
}

async function createPerson(p, questions) {
  // 1. Login account (already confirmed, no email needed)
  const { data, error } = await admin.auth.admin.createUser({
    email: p.email, password: PASSWORD, email_confirm: true,
  })
  if (error) {
    console.log(`  ⚠️  ${p.email}: ${error.message} (skipped)`)
    return null
  }
  const id = data.user.id   // the step 2 trigger already created an empty profile row

  // 2. Profile details
  const { error: profileError } = await admin.from('profiles').update({
    full_name: p.name,
    dob: dobForAge(p.age),
    gender: p.gender,
    interested_in: p.interestedIn,
    city: p.city ?? CITY,
    area: p.area ?? pick(AREAS),
    bio: p.bio ?? pick(BIOS),
    intent: p.intent ?? pick(INTENTS),
    interests: p.interests ?? pickMany(INTERESTS, 4),
    pref_age_min: 21,
    pref_age_max: 32,
    verification_status: p.verified === false ? 'unverified' : 'verified',
    onboarding_complete: true,
    is_admin: p.isAdmin ?? false,
  }).eq('id', id)
  if (profileError) throw profileError

  // 3. Two photos (same avatar, different backgrounds) + tiny 16px previews
  const backgrounds = ['ffd5dc', 'b6e3f4']
  for (let n = 0; n < 2; n++) {
    const path = `${id}/${n}.png`
    const full = await avatarPng(p.name, 256, backgrounds[n])
    const tiny = await avatarPng(p.name, 16, backgrounds[n])
    const up1 = await admin.storage.from('photos').upload(path, full, { contentType: 'image/png', upsert: true })
    if (up1.error) throw up1.error
    const up2 = await admin.storage.from('previews').upload(path, tiny, { contentType: 'image/png', upsert: true })
    if (up2.error) throw up2.error
    await admin.from('photos').insert({ user_id: id, path, position: n })
  }

  // 4. A selfie, only for the user waiting in the admin's verification queue
  if (p.verified === false) {
    const selfiePath = `${id}/selfie.png`
    const selfie = await avatarPng(p.name, 256, 'd1d4f9')
    await admin.storage.from('selfies').upload(selfiePath, selfie, { contentType: 'image/png', upsert: true })
    await admin.from('profiles').update({ selfie_path: selfiePath }).eq('id', id)
  }

  // 5. Three prompts
  const promptRows = pickMany(Object.keys(PROMPT_BANK), 3).map((q) => ({
    user_id: id, question: q, answer: pick(PROMPT_BANK[q]),
  }))
  await admin.from('prompts').insert(promptRows)

  // 6. Questionnaire answers (fans/evaluators copy the base answers, others are 60% similar)
  const answerRows = questions.map((q, i) => ({
    user_id: id,
    question_id: q.id,
    answer: p.exactBase || Math.random() < 0.6
      ? BASE_ANSWERS[i]
      : Math.floor(Math.random() * q.options.length),
    importance: 1 + Math.floor(Math.random() * 3),
  }))
  await admin.from('answers').insert(answerRows)

  console.log(`  ✅ ${p.name} (${p.email})`)
  return id
}

async function like(fromId, toId) {
  await admin.from('actions').upsert({ from_user: fromId, to_user: toId, action: 'like' })
}

async function main() {
  console.log('🌱 Seeding Vibely demo data (this takes a few minutes)...\n')

  const { data: questions, error: qError } = await admin.from('questions').select('id, options').order('id')
  if (qError) throw qError

  // --- Evaluator + admin accounts ---
  const her = await createPerson({
    email: 'evaluator.her@vibely.test', name: 'Aisha', gender: 'woman', interestedIn: ['man'],
    age: 24, area: 'Koramangala', intent: 'serious', interests: EVALUATOR_INTERESTS, exactBase: true,
    bio: 'Product person who loves long walks, filter coffee and good books.',
  }, questions)

  const him = await createPerson({
    email: 'evaluator.him@vibely.test', name: 'Dev', gender: 'man', interestedIn: ['woman'],
    age: 26, area: 'Indiranagar', intent: 'serious', interests: EVALUATOR_INTERESTS, exactBase: true,
    bio: 'Backend engineer, weekend trekker, terrible singer.',
  }, questions)

  await createPerson({
    email: 'admin@vibely.test', name: 'Vibely Admin', gender: 'woman', interestedIn: [],
    age: 27, city: 'Other', intent: 'open', isAdmin: true, exactBase: true,
  }, questions)

  // --- 80 demo profiles (40 women, 40 men) ---
  const WOMEN = ['Ananya', 'Diya', 'Ishita', 'Kavya', 'Meera', 'Nisha', 'Pooja', 'Riya', 'Sneha', 'Tanvi',
    'Aditi', 'Shreya', 'Aarohi', 'Bhavana', 'Chaitra', 'Deepika', 'Esha', 'Gayatri', 'Harini', 'Ira',
    'Janvi', 'Kriti', 'Lavanya', 'Mahi', 'Nandini', 'Ojasvi', 'Pallavi', 'Radhika', 'Sanjana', 'Tara',
    'Urvi', 'Vaishnavi', 'Yamini', 'Zoya', 'Anjali', 'Bhoomi', 'Divya', 'Keerthi', 'Madhuri', 'Shruti']
  const MEN = ['Aarav', 'Rohan', 'Karthik', 'Vikram', 'Aditya', 'Nikhil', 'Siddharth', 'Rahul', 'Varun', 'Kabir',
    'Pranav', 'Harsh', 'Arnav', 'Dhruv', 'Ishaan', 'Krish', 'Manav', 'Neel', 'Om', 'Parth',
    'Raghav', 'Sameer', 'Tejas', 'Uday', 'Vihaan', 'Yash', 'Abhishek', 'Bharat', 'Chirag', 'Darshan',
    'Gaurav', 'Hemant', 'Jay', 'Kunal', 'Lakshya', 'Mihir', 'Naveen', 'Prateek', 'Rishi', 'Shaurya']

  const fans = { women: [], men: [] }
  const allDemoIds = []

  for (const [gender, names, interestedIn, fanList] of [
    ['woman', WOMEN, ['man'], fans.women],
    ['man', MEN, ['woman'], fans.men],
  ]) {
    for (const [i, name] of names.entries()) {
      const isFan = i < 3
      const id = await createPerson({
        email: `${name.toLowerCase()}@vibely.test`, name, gender, interestedIn,
        age: 22 + (i % 8),
        ...(isFan && { exactBase: true, intent: 'serious', interests: [...pickMany(EVALUATOR_INTERESTS, 2), pick(INTERESTS)] }),
      }, questions)
      if (id) {
        allDemoIds.push(id)
        if (isFan) fanList.push(id)
      }
    }
  }

  // --- One user waiting for selfie verification ---
  await createPerson({
    email: 'neha@vibely.test', name: 'Neha', gender: 'woman', interestedIn: ['man'],
    age: 25, verified: false,
  }, questions)

  if (her && him) {
    for (const id of fans.men) await like(id, her)
    for (const id of fans.women) await like(id, him)

    // Aisha & Dev: matched, chatting, and Dev has suggested a date
    await like(her, him)
    await like(him, her)
    const [a, b] = [her, him].sort()
    const { data: match } = await admin.from('matches').select('id').eq('user_a', a).eq('user_b', b).single()

    const chat = [
      [her, 'Hi Dev! Saw your trekking prompt. How early is a Nandi Hills sunrise trek? 😄'],
      [him, 'Haha, 4:30 AM alarm! Totally worth it though. Do you trek?'],
      [her, 'Only if there is filter coffee at the end ☕'],
    ]
    for (const [sender, content] of chat) {
      await admin.from('messages').insert({ match_id: match.id, sender_id: sender, content })
    }

    const when = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
    when.setUTCHours(12, 30, 0, 0)                       // 6:00 PM in India
    await admin.from('date_plans').insert({
      match_id: match.id, proposed_by: him, place: 'Third Wave Coffee', area: 'Koramangala', plan_time: when.toISOString(),
    })
    const whenText = when.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    })
    await admin.from('messages').insert({
      match_id: match.id, sender_id: him, content: `📅 Date idea: Third Wave Coffee, Koramangala on ${whenText}`,
    })
    console.log('\n  💬 Aisha & Dev matched, chatting, with a date suggestion waiting')
  }

  // --- Sample report for the admin ---
  const { data: reported } = await admin.from('profiles').select('id').eq('full_name', 'Harsh').single()
  const { data: reporter } = await admin.from('profiles').select('id').eq('full_name', 'Tanvi').single()
  if (reported && reporter) {
    await admin.from('reports').insert({
      reporter_id: reporter.id, reported_id: reported.id, reason: 'spam',
      details: 'Keeps sending links to an investment scheme.',
    })
    console.log('  🚩 Sample report created')
  }

  // --- Demo RSVPs so meetups show who's going ---
  const { data: events } = await admin.from('events').select('id').gte('starts_at', new Date().toISOString())
  for (const ev of events ?? []) {
    const goers = pickMany(allDemoIds, 4 + Math.floor(Math.random() * 6))
    for (const uid of goers) await admin.from('event_rsvps').insert({ event_id: ev.id, user_id: uid })
  }
  console.log(`  🎉 RSVPs added to ${events?.length ?? 0} meetups`)

  await admin.from('daily_picks').delete().neq('score', -1)
  console.log(`\n🎉 Done! All demo accounts use the password: ${PASSWORD}`)
}

main().catch((err) => {
  console.error('\n❌ Seeding failed:', err.message ?? err)
  process.exit(1)
})