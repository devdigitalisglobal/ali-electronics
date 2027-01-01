# Ali Electronics

Management system for an electronics and home appliance store. **In progress.**

## Built
Login and roles, staff logins (admin adds, resets and switches off), branch manager without suppliers, costs or profit, supplier profiles, dashboard with charts, products (list, add, edit), POS with serial numbers and split payment, invoices (A4 / 80mm, print to PDF, WhatsApp text), customers, suppliers and payments, stock by supplier (several products per purchase, optional serial numbers) and removal by quantity, deliveries, warranty claims, expenses and daily cash, sales/profit/tax report with CSV export, shop profile, demo data with one-click removal.

## Not built yet
Returns, exchanges and refunds, quotations, hold/resume, advance booking, discount approval, targets and commission, two-factor login, audit log screen, barcode labels, Excel import, product images, purchase returns, stock count, branches, other reports, scheduled low-stock check, backups, FBR.

## Run
1. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable key. `SUPABASE_SECRET_KEY` is server only and is needed to create staff logins.
2. Apply `supabase/migrations/` in order, then optionally `supabase/seed_demo.sql` (after the first admin exists).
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
