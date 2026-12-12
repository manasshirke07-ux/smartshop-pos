# Tejas Collection — Multi-Service Counter & Analytics PWA

A production-ready, responsive **Shop Management & Point of Sale (POS)** web application built with **React + Vite + TypeScript + Tailwind CSS + Recharts**, installable as a **Progressive Web App (PWA)** on **Android** and **Laptop (Desktop)**, with live cross-device cloud sync via **Supabase** and instant **Vercel** deployment.

---

## Key Features

- **Login Screen (`9595122726` / `2004`):** Username & 4-digit passcode login supporting both touch taps (Android) and physical keyboard entry (Laptop), shake animation on invalid credentials, and a one-tap **Lock App** button.
- **7 Dynamic Multi-Service Counter Flows:**
  1. **Recharge** (`Airtel`, `JIO`, `VI`, `BSNL`)
  2. **New SIM** (`Airtel`, `JIO`, `VI`, `BSNL`)
  3. **Simax** (`Airtel`, `JIO`, `VI`, `BSNL`)
  4. **Port SIM Card** (Old SIM vs. New SIM with duplicate-operator prevention)
  5. **Bill** (`LightBill` + required Bill Number)
  6. **Product** (11 categories: `Earbuds`, `Weired Headphones`, `Neckband`, `Watch`, `Charger`, `USB Cable`, `Light`, `Aggarbatti`, `Massager`, `Powerbank`, `Other`)
  7. **Bank Services**:
     - **AEPS** (`Deposit` / `Withdrawal` + required `Money Transfer?` Yes/No toggle — auto-redirects to Money Transfer when `Yes`, calculates Withdrawal − Money Transferred, and applies the common/higher ₹10-per-₹1,000 charge)
     - **New Account Opening** (Auto-fills ₹750 / ₹350 for Airtel and ₹700 / ₹300 for Fino)
     - **Money Transfer** (`New Registration` / `Already Registered` with ₹10 per ₹1,000 charge)
- **Multi-Item Customer Cart & Change Calculator:** Combine multiple services into one bill, track `Online` vs. `Offline (Cash)` totals, enter Customer Given amount with `+₹100`, `+₹200`, `+₹500`, and `Exact Amount` chips, view **Amount to Return** or **Remaining Due**, and complete transactions with exact IST timestamps (`DD/MM/YYYY, hh:mm:ss AM/PM`).
- **History, Filtering & CSV Export:** Quick date presets (`Today`, `Yesterday`, `Last 7 Days`, `This Month`, `Custom Range`, `All Time`), Category / Sub-Category / Payment Mode filters, live search, sorting, live recalculated totals, receipt viewer modal, delete confirmation, and Excel-compatible CSV export.
- **Analytics Dashboard (Recharts):** Daily KPI cards, toggleable Daily/Weekly/Monthly Bar & Line trend charts, Category-wise Donut chart, Online vs. Offline split, and Operator & Bank Service horizontal performance bars.
- **Dual Sync Mode:** Live **Supabase (PostgreSQL + Realtime)** sync across Laptop and Android, with automatic **LocalStorage fallback** if `.env` keys are not configured.

---

## 1. Local Development

```bash
npm install
npm run dev
```

To test immediately without Supabase, simply run `npm run dev` — the app automatically uses **LocalStorage fallback mode** (you can also load sample demo data under **Settings → Load Sample Demo Data**).

---

## 2. Connect Supabase (Live Laptop ↔ Android Sync)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
3. Go to **Project Settings → API** and copy your **Project URL** and **anon public key**.
4. Create a `.env` file in the project root (based on `.env.example`):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

5. Restart `npm run dev` (or add these two variables to Vercel).

---

## 3. Deploy to Vercel (via GitHub)

1. Initialize Git and push to a new GitHub repository:

```bash
git init
git add .
git commit -m "Initial SmartShop POS PWA"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

2. Go to [vercel.com](https://vercel.com), click **Add New → Project**, and import your GitHub repository.
3. Framework Preset will auto-detect **Vite** (`npm run build`, output directory `dist`).
4. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. The included `vercel.json` handles SPA routing and PWA service worker headers automatically.

---

## 4. Install on Android (Full-Screen App)

1. Open your deployed Vercel URL in **Chrome on Android**.
2. Tap the **⋮** menu (top-right) and choose **Add to Home screen** / **Install app** (or tap **Install App Now** inside the app's **Settings** page).
3. Launch **Tejas Collection** from your Android home screen — it opens full-screen like a native app and syncs live with your laptop.
