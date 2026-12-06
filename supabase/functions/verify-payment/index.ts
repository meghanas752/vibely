import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// HMAC-SHA256 as a hex string: how Razorpay signs payments
async function hmacHex(secret: string, message: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    // 1. Who is calling?
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'Please log in again.' }, 401)

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json()
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return json({ error: 'Missing payment details.' }, 400)
    }

    const keyId = Deno.env.get('RAZORPAY_KEY_ID')!
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!

    // 2. Check the signature: proves Razorpay really confirmed this payment
    const expected = await hmacHex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`)
    if (expected !== razorpay_signature) return json({ error: 'Payment verification failed.' }, 400)

    // 3. Check the order belongs to THIS user
    const res = await fetch(`https://api.razorpay.com/v1/orders/${razorpay_order_id}`, {
      headers: { Authorization: 'Basic ' + btoa(`${keyId}:${keySecret}`) },
    })
    const order = await res.json()
    if (!res.ok || order.notes?.user_id !== user.id) {
      return json({ error: 'This order does not belong to your account.' }, 400)
    }

    // 4. Record the payment (unique payment ID = can't be reused), then activate Premium
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    const { error: payError } = await admin.from('payments').insert({
      user_id: user.id,
      plan: order.notes.plan,
      amount: order.amount,
      razorpay_order_id,
      razorpay_payment_id,
    })
    if (payError) return json({ error: 'This payment has already been used.' }, 400)

    await admin.from('profiles').update({ is_premium: true }).eq('id', user.id)

    // Regenerate today's picks so the user immediately gets 10
    const today = new Date().toISOString().split('T')[0]
    await admin.from('daily_picks').delete().eq('user_id', user.id).eq('pick_date', today)

    return json({ success: true })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})