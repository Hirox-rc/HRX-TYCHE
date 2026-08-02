Killzone — Trading Tracker

A full-stack replacement for your `New_Trading_Tracker_2026` workbook: Trade Log, Daily Checklist gate,
Session Heatmap, Monthly Analysis, Best Hours, SL Analysis, Weekly Review, ICT Reference, Checklist Guide,
and Settings — with real email/password login, a free cloud database, and dark/light mode.

Every auto-calc formula (margin ↔ risk %, L/CAL, LEV, R:R, gross/net PnL, PnL %, the cascading wallet
balance, and the 4H/1H trade gate lookup) is ported exactly from your sheet and verified against your
actual May 2026 numbers — see `src/lib/calculations.ts`.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **Backend:** Supabase (Postgres database + email/password auth) — free tier, no server to manage
- **Hosting:** Vercel or Netlify (free tier)

You do not need to run or pay for a separate backend server — the browser talks directly to Supabase,
which enforces that you can only ever see your own data (Row Level Security).

---

## 1. Create your free Supabase project (5 min)

1. Go to [supabase.com](https://supabase.com) → **Start your project** → sign up (free).
2. **New project** → pick a name (e.g. `killzone-tracker`), set a database password (save it somewhere),
   choose the region closest to you → **Create new project**. Wait ~2 minutes for it to provision.
3. In the left sidebar go to **SQL Editor** → **New query**.
4. Open `supabase/schema.sql` from this project, copy the entire contents, paste into the SQL Editor, and
   click **Run**. This creates every table, security policy, and trigger. It's safe to run more than once.
5. Go to **Settings → API**. You'll need two values from this page in step 3 below:
   - **Project URL**
   - **anon public** key

By default Supabase requires email confirmation before first sign-in. For a personal single-user tool you
can turn this off so you can log in immediately: **Authentication → Providers → Email → toggle off "Confirm
email"** (or just check your inbox and click the confirmation link — either works).

## 2. Run it locally first (optional but recommended)

```bash
npm install
cp .env.example .env
# edit .env and paste in your Project URL and anon key from step 1.5
npm run dev
```

Open the printed `localhost` URL, click **"First time here? Create your account"**, and sign up with your
own email and a password. That's your only account — there's no public sign-up flow exposed anywhere else,
and Row Level Security means no one else could see your data even if they signed up separately.

## 3. Deploy for free (Vercel)

1. Push this project to a GitHub repo (**Create repository → drag these files in**, or `git init && git add . && git commit -m "init" && git push` to a new repo).
2. Go to [vercel.com](https://vercel.com) → sign up with GitHub (free) → **Add New → Project** → import your repo.
3. Vercel auto-detects Vite. Before deploying, open **Environment Variables** and add:
   - `VITE_SUPABASE_URL` = your Project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon public key
4. Click **Deploy**. In ~1 minute you'll have a live `https://your-project.vercel.app` URL you can open from
   your phone or any browser.

(Netlify works the same way: import repo, set the same two env vars, deploy. Build command `npm run build`,
publish directory `dist`.)

## 4. Sign in from anywhere

Visit your live URL, sign in with the account you created in step 2 (or create it now if you skipped local
testing). Bookmark it on your phone — it's a normal responsive web app, no app-store install needed.

---

## What's inside

| Page | Replaces |
|---|---|
| Dashboard | Analyst Pro + Dashboard — overall performance, killzone ring, session/setup/bias breakdowns |
| Trade Log | Trade Log + 8 monthly Log sheets — one filterable table, full auto-calc |
| Daily Checklist | Daily Checklist — 1D/4H/1H gate, drives the Trade Log's Trade Gate column |
| Session Heatmap | Session Heatmap + 8 monthly Heatmaps — click-to-cycle grid, plus a radial view |
| Monthly Analysis | Monthly Analysis — signal counts by session per month |
| Best Hours | Best Hours — hourly ranking, prime windows, dead zones |
| SL Analysis | SL Analysis — signal-based and actual-trade-based stop-loss rates |
| Weekly Review | Weekly Review — auto-aggregated weeks + your notes |
| ICT Reference | ICT Reference — concept glossary + formula guide |
| Checklist Guide | Checklist Guide — the gate workflow explained |
| Settings | Pro Settings — editable dropdown lists + session/killzone hour ranges |

## Notes on a few design decisions

- **One Trade Log, not twelve.** Your sheet had a Log tab per month; the app has one `trades` table you
  filter by month/pair. Same data, no copy-pasting between tabs.
- **Wallet balance.** Each trade's starting balance normally carries forward from the previous trade's Next
  Wallet automatically. Use "Reset Wallet ($)" in the trade form only when you want to manually reset the
  balance (e.g. after a deposit/withdrawal) — exactly like overwriting the Wallet cell in Excel.
- **Margin vs Risk %.** Pick "Enter by: Margin $" or "Risk %" per trade — whichever you know — and the app
  computes the other, mirroring the sheet's dual formula.
- **Killzone/session hours are editable** in Settings, since these evolve over time.

## Local development

```bash
npm run dev      # start dev server
npm run build    # type-check + production build to dist/
npm run preview  # preview the production build locally
```
