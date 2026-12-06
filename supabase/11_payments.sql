-- =========================================
-- VIBELY: PAYMENTS (Razorpay)
-- =========================================

-- Every verified payment is recorded; the unique payment ID stops a payment being reused
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null,
  amount int not null,                          -- in paise: ₹599 = 59900
  razorpay_order_id text not null,
  razorpay_payment_id text not null unique,
  created_at timestamptz not null default now()
);
alter table public.payments enable row level security;
grant select on public.payments to authenticated;

create policy "payments: read own" on public.payments
  for select to authenticated using (user_id = auth.uid());

-- The free demo upgrade must no longer exist (it would let anyone get Premium for free)
drop function public.activate_premium_demo();