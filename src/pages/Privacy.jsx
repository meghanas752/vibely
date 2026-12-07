import BackLink from '../components/BackLink'

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
      <div className="space-y-2 text-sm text-gray-700">{children}</div>
    </section>
  )
}

export default function Privacy() {
  return (
    <div className="min-h-screen bg-rose-50 px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6 rounded-2xl bg-white p-8 shadow">
        <BackLink />
        <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
        <p className="text-sm text-gray-500">
          Vibely is a demo product built as part of an eLitmus assignment. This policy explains
          how the app handles personal data, in line with India's Digital Personal Data Protection Act, 2023.
        </p>

        <Section title="1. What we collect">
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Account:</b> email address and password (stored only as a secure hash).</li>
            <li><b>Profile:</b> first name, date of birth (only your age is shown), gender, who you're interested in, city and area, bio, interests, intent and prompt answers.</li>
            <li><b>Photos:</b> your profile photos, plus a tiny blurred preview of each.</li>
            <li><b>Verification selfie:</b> a live camera selfie in a randomly assigned pose, used only to confirm you are the person in your photos.</li>
            <li><b>Compatibility answers:</b> used only to calculate match scores.</li>
            <li><b>Activity:</b> likes, passes, matches, messages, reports and blocks.</li>
            <li><b>Payments:</b> if you buy Premium, we store the plan, amount and Razorpay order/payment IDs. Your card, UPI or bank details are handled by Razorpay and never reach our servers.</li>
          </ul>
        </Section>

        <Section title="2. What we don't collect">
          <p>We don't track your precise GPS location, read your contacts, show you ads, or sell your data to anyone.</p>
        </Section>

        <Section title="3. Who can see what">
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Other users</b> see your name, age, area, bio, intent, interests, prompts and a <b>blurred</b> photo preview.</li>
            <li><b>Your real photos</b> are visible only to a match, after you have both sent a message. Closing or blocking a chat removes that access.</li>
            <li><b>Your selfie</b> is seen only by you and our safety team, never by other users.</li>
            <li><b>Your questionnaire answers</b> are never shown to anyone. Other users only see answers you both share, as "Why you vibe".</li>
            <li><b>Your email</b> is never shown to other users.</li>
          </ul>
        </Section>

        <Section title="4. How your data is protected">
          <p>
            Data is stored in a managed PostgreSQL database (Supabase). Database-level security rules
            ensure each user can only access the data they're allowed to. Photos and selfies are kept in
            private storage, and passwords are never stored in readable form.
          </p>
        </Section>

        <Section title="5. Your rights">
          <ul className="list-disc space-y-1 pl-5">
            <li><b>Access and correct:</b> view and edit your profile at any time (Settings → Edit profile).</li>
            <li><b>Erase:</b> delete your account in Settings. Your profile, photos, selfie, answers, matches and messages are permanently deleted.</li>
            <li><b>Withdraw consent:</b> deleting your account stops all processing of your data.</li>
            <li><b>Complain:</b> contact our Grievance Officer at grievance@vibely.example.</li>
          </ul>
        </Section>

        <Section title="6. Age">
          <p>Vibely is only for people aged 18 or older. Accounts found to belong to minors are removed.</p>
        </Section>
      </div>
    </div>
  )
}