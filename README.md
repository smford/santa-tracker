# Santa Tracker — North Pole Command (PWA)

A zero-backend, privacy-first Christmas Eve **Progressive Web App (PWA)** featuring a live deterministic Santa map, Nice List child lookup, hidden adult Admin Portal ("Santa's Area"), and 3 offline-capable Elf Arcade mini-games.

## GitHub Pages Setup
1. Push this repository to GitHub on the `main` branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow automatically deploys the site on every push to `main`.

## Installing on Tablets & Phones
### iPadOS / iOS (Safari)
1. Open the live GitHub Pages URL in **Safari**.
2. Tap the **Share** button (square with upward arrow).
3. Tap **Add to Home Screen** and confirm.

### Android (Chrome)
1. Open the live GitHub Pages URL in **Chrome**.
2. Tap the **⋮** menu (or the install banner) and select **Install app** / **Add to Home screen**.

## Accessing Santa's Area (Hidden Admin Portal)
- **5 rapid taps** or a **3-second press-and-hold** on the **North Pole emblem** (top-left) or the **footer** opens **Santa's Area**.
- On first open, enter a **4+ digit PIN** to set your Admin PIN (stored as a SHA-256 hash in `localStorage`).

## Time Override & Preview
- Inside **Santa's Area → Time & Simulation Override**, choose:
  - **Live UTC Clock** (default)
  - **Simulated Christmas Eve** (pick any date/time)
  - **Instant "Santa is Approaching!"** (sets simulated time to 15 minutes before the active child's city, triggering Bedtime Mode)
- Use **Preview** next to any child profile to jump straight to their Nice List card.

## JSON Backup & Restore Between Tablets
- Use **Export JSON** in Santa's Area to download `santa-tracker-backup.json`.
- On another tablet, open Santa's Area and use **Import JSON** to restore all profiles, PIN, and high scores.

## Troubleshooting Service Worker Cache Refreshes
- If an update does not appear immediately, close all open tabs of the app and reopen, or increment `CACHE_VERSION` in `sw.js`.
- In browser DevTools → **Application → Service Workers**, you can also click **Unregister** and reload.
