# SwachhSetu Ashta (Next.js + shadcn/ui + Vercel)

**Made by VIT Bhopal Students** — A civic waste-management & dustbin request web platform for **Ashta (Sehore District, MP)**.

## Tech Stack
- **Framework:** Next.js (App Router, TypeScript)
- **UI Library:** shadcn/ui + Tailwind CSS v4 + Lucide Icons (Nature-themed, English / हिन्दी bilingual)
- **Database:** Neon Serverless Postgres (`DATABASE_URL`) on Vercel, with automatic local JSON fallback (`.data/swachh_setu_store.json`) for zero-config local runs
- **Maps:** Google Maps (Road & Satellite embeds + N/S/E/W pin-mover + GPS + link parser) & Apple Maps links

## Run Locally
```powershell
npm install
npm run dev
```
Open `http://localhost:3000`.

## Deploy on Vercel (Free)
1. Push this project to GitHub (`havarzan/swachhsetu-ashta`).
2. Import the repository in **Vercel** (`vercel.com` → **Add New Project** → **Deploy**).
3. **Connect a Persistent Database (Recommended for Production):**
   - In your Vercel project → **Storage** → **Create Database** → choose **Neon** (free Postgres tier).
   - Vercel automatically injects `DATABASE_URL` and your tables & default accounts auto-initialize on the first request.

## Default Accounts
- **Team Creators:** `creator` / `vitbhopal2026`, `harsh` / `vitbhopal2026`, `anshu` / `vitbhopal2026`
- **Nagar Palika Official:** `officer` / `ashta2026`
- **Citizens:** Self-register directly on the first page (**Citizen Sign Up**)
