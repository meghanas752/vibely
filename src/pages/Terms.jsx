import BackLink from '../components/BackLink'

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
      <div className="space-y-2 text-sm text-gray-700">{children}</div>
    </section>
  )
}

export default function Terms() {
  return (
    <div className="min-h-screen bg-rose-50 px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6 rounded-2xl bg-white p-8 shadow">
        <BackLink />
        <h1 className="text-3xl font-bold text-gray-900">Terms & Community Guidelines</h1>
        <p className="text-sm text-gray-500">Vibely is a demo product built as part of an eLitmus assignment.</p>

        <Section title="1. Who can use Vibely">
          <ul className="list-disc space-y-1 pl-5">
            <li>You must be 18 or older.</li>
            <li>One account per person, with your real identity and your own photos.</li>
            <li>You must complete live selfie verification to appear in other people's picks.</li>
          </ul>
        </Section>

        <Section title="2. Community guidelines">
          <p>Be respectful. The following will get your account restricted or removed:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Harassment, threats, hate speech or bullying</li>
            <li>Nudity or sexual content</li>
            <li>Fake profiles, impersonation or using someone else's photos</li>
            <li>Scams, spam, selling products or asking for money</li>
            <li>Anything involving minors</li>
          </ul>
        </Section>

        <Section title="3. Safety and moderation">
          <ul className="list-disc space-y-1 pl-5">
            <li>You can report or block anyone at any time. Reporting also blocks them for you.</li>
            <li>Profiles reported by several people are hidden automatically until our team reviews them.</li>
            <li>If your account is restricted, we'll tell you why, and you can appeal to a real person.</li>
          </ul>
        </Section>

        <Section title="4. Premium">
          <p>
            Premium is an optional subscription that adds convenience (more daily picks, seeing who liked you).
            Safety features and chatting with matches are always free. Payments are processed by Razorpay;
            this demo runs in Razorpay test mode, so no real money is charged.
          </p>
        </Section>

        <Section title="5. Meeting in person">
          <p>
            Meet in public places, tell a friend where you're going, and arrange your own transport.
            Never send money to someone you met on the app. Vibely cannot guarantee anyone's behaviour offline.
          </p>
        </Section>

        <Section title="6. Ending your account">
          <p>
            You can delete your account at any time in Settings. We may suspend accounts that break these
            guidelines, with the right to appeal.
          </p>
        </Section>
      </div>
    </div>
  )
}