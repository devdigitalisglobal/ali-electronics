# Ali Electronics

Management system for an electronics and home appliance store. **In progress.**

## Built so far
- Database: roles, audit log, products, suppliers, purchases, serial numbers, stock, with Row Level Security
- App: sign in, forced password change, 30-minute idle sign-out, light/dark shell, basic dashboard, product list and search

## Not built yet
Add/edit screens, POS, bills, delivery, warranty, expenses, cash closing, reports, settings, user management, two-factor login, FBR, demo data, backups.

## Run
1. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable key.
2. Apply `supabase/migrations/` in order.
3. `npm install && npm run dev`

Database tests (needs local PostgreSQL 16): `./supabase/tests/run.sh`

## First admin
1. In Supabase, Authentication settings: turn **off** new user sign-ups.
2. Authentication > Users > Add user: your email and a temporary password that you choose.
3. In the SQL editor, with your email:
   ```sql
   insert into public.profiles (id, full_name, role)
   select id, 'Admin', 'admin' from auth.users where email = 'you@example.com';
   ```
4. Sign in. The app makes you set your own password.
