# Trade CRM — Deployment Guide
## Goemans · Tasco | Estimated time: 45 minutes

---

## STEP 1 — Create your Supabase database (15 min)

1. Go to **https://supabase.com** and click "Start your project"
2. Sign up with your email (free, no credit card)
3. Click **"New project"**
   - Name it: `trade-crm`
   - Set a strong database password (save it somewhere)
   - Region: **US East (N. Virginia)** — closest to Ontario
   - Click "Create new project" and wait ~2 minutes

4. Once ready, click **"SQL Editor"** in the left sidebar
5. Click **"New query"**
6. Open the file `supabase-setup.sql` from this folder, copy ALL of it, paste it in, click **"Run"**
   - You should see "Success. No rows returned"

7. Go to **Settings → Authentication → Email** and turn OFF **"Enable email confirmations"**
   - This lets your team sign up without needing to verify email first

8. Go to **Settings → API** and copy two values:
   - **Project URL** (looks like: `https://abcdefgh.supabase.co`)
   - **anon / public key** (long string starting with `eyJ...`)

---

## STEP 2 — Set up the project files (5 min)

1. In this folder, find the file called `.env.example`
2. Make a copy of it and rename the copy to `.env`
3. Open `.env` and fill in your two values from Step 1:

```
VITE_SUPABASE_URL=https://your-actual-url.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...your-actual-key...
```

---

## STEP 3 — Deploy to Vercel (15 min)

### Option A: Deploy via GitHub (recommended)

1. Go to **https://github.com** and create a free account if you don't have one
2. Create a **New repository**, name it `trade-crm`, make it Private, click "Create repository"
3. Upload all files from this folder into the repository (drag and drop in the browser)

4. Go to **https://vercel.com** and sign up (free, use your GitHub account)
5. Click **"Add New Project"** → Import your `trade-crm` repository
6. Before clicking Deploy, click **"Environment Variables"** and add:
   - `VITE_SUPABASE_URL` → your Supabase URL
   - `VITE_SUPABASE_ANON_KEY` → your Supabase anon key
7. Click **"Deploy"** — takes about 2 minutes

### Option B: Deploy via Vercel CLI (if you have Node.js installed)

```bash
cd trade-crm
npm install
npx vercel --prod
```

---

## STEP 4 — Your URL is live (1 min)

Vercel gives you a URL like: `https://trade-crm-abc123.vercel.app`

Share this URL with your team. That's it.

---

## STEP 5 (Optional) — Custom domain

If you own `goemans.com` or `tasco.com`:

1. In Vercel → your project → Settings → Domains
2. Add `crm.goemans.com`
3. Vercel will show you a DNS record to add (type CNAME)
4. Log into your domain registrar (GoDaddy, Cloudflare, etc.)
5. Add that DNS record — propagates in 5–30 minutes

---

## First login

1. Open your URL
2. Click "Create Account"
3. Set yourself up as **Admin** role
4. Share the URL with your team — each person creates their own account

---

## Notes for your team

- **Associates** see only their own contacts and referrals
- **Managers** see all contacts across their store
- **Admin** sees everything across all 12 stores, plus Team & Stores and Leaderboard pages
- All data is stored securely in your Supabase database — you own it completely
- Passwords are encrypted by Supabase Auth — never stored in plain text

---

## Need help?

If you get stuck on any step, the most common issues are:
- **"Missing environment variables"** → check your .env file has the right values
- **"Invalid API key"** → make sure you copied the `anon/public` key, not the `service_role` key
- **Login doesn't work after signup** → make sure email confirmation is turned OFF in Supabase Auth settings
