# RANKUP

Solo, offline-first mobile web app (PWA) for self-care and anti-procrastination with:
- 40 original competitive ranks across 8 tiers (`Iron` → `Silver` → `Gold` → `Diamond` → `Emerald` → `Sentinel` → `Stormwing` → `Zenith`, 5 ranks per tier with unique Rank 4 & 5 titles)
- Prestige system (Roman-numeral medallions + `+5% XP` bonus per Prestige, capped at `+50%`)
- Fixed difficulty XP tiers (`Easy`, `Medium`, `Hard`, `Boss`) — no manual XP editing
- Flexible schedules: Weekly, Bi-weekly, Monthly, Quarterly, Every X Days, and One-time
- End-of-day missed-task XP penalties (with deranking & Daily Debrief)
- 100% private local storage + JSON backup export/import

## Deploy to GitHub Pages (Free)

### Option A: Upload directly in browser (no install needed)
1. Create a new **public** repository on [github.com](https://github.com/new) named `rankup`.
2. Click **Add file → Upload files** and drag all files from this folder (including `index.html`, `styles.css`, `app.js`, `ranks.js`, `storage.js`, `audio.js`, `manifest.json`, `icon.svg`, `sw.js`, and `.nojekyll`).
3. Click **Commit changes**.
4. Go to **Settings → Pages**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/ (root)`
   - Click **Save**.
5. After ~1 minute, your app is live at:
   `https://<your-username>.github.io/rankup/`

### Option B: Push from your computer with Git
Install [Git](https://git-scm.com/download/win) (or [GitHub Desktop](https://desktop.github.com/)), then in this folder run:
```bash
git init
git add .
git commit -m "Initial RANKUP app"
git branch -M main
git remote add origin https://github.com/<your-username>/rankup.git
git push -u origin main
```

## Install on Your Phone
- **iPhone (Safari)**: Open the GitHub Pages URL → tap **Share** → **Add to Home Screen**. Always open the app from the Home Screen icon afterward (iOS isolates its saved data from regular Safari tabs).
- **Android (Chrome)**: Open the GitHub Pages URL → tap the menu (**⋮**) → **Install app** / **Add to Home screen**.

## Updates & Saved Data
- Your routines, XP, rank, Prestige, streaks, and history are stored locally in your phone browser's `localStorage` (`rankup_solo_v1`).
- **Pushing updates to GitHub will NOT erase your saved progress.**
- The service worker (`sw.js`) uses **network-first with offline cache fallback**, so your phone automatically pulls new updates when online and still runs fully offline.
- Use **Record → Export Backup** periodically to save a `.json` backup copy of your progress.
