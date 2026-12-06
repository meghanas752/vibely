import { createClient } from 'npm:@supabase/supabase-js@2'

// Prices are decided on the SERVER, in paise (₹249 = 24900)
const PLANS: Record<string, number> = { monthly: 24900, quarterly: 59900 }

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  // Browsers send an OPTIONS "pre-flight" request first
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    // 1. Who is calling? (the logged-in user's token)
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'Please log in again.' }, 401)

    // 2. Which plan? The price comes from OUR list, never from the browser
    const { plan } = await req.json()
    const amount = PLANS[plan]
    if (!amount) return json({ error: 'Invalid plan.' }, 400)

    // 3. Create the order at Razorpay
    const keyId = Deno.env.get('RAZORPAY_KEY_ID')!
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + btoa(`${keyId}:${keySecret}`),
      },
      body: JSON.stringify({
        amount,
        currency: 'INR',
        receipt: `vibely_${Date.now()}`,
        notes: { user_id: user.id, plan },     // remember who this order is for
      }),
    })
    const order = await res.json()
    if (!res.ok) return json({ error: order.error?.description ?? 'Could not create the order.' }, 502)

    // 4. Return only what the checkout popup needs (Key ID is public; the secret never leaves the server)
    return json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})