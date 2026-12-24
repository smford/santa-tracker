# Santa Tracker — North Pole Command (PWA)

🌐 **Live Website:** [http://stephenford.org/santa-tracker/](http://stephenford.org/santa-tracker/)

A zero-backend, privacy-first Christmas Eve **Progressive Web App (PWA)** featuring a live deterministic Santa map, Nice List lookup with Naughty-or-Nice barometer, hidden adult Admin Portal ("Santa's Area") with QR-code device sync, and 4 offline-capable Elf Arcade mini-games.

## Privacy & Zero-Backend Storage
- **100% Client-Side:** There is no backend server, no database, and no user tracking.
- **Browser `localStorage` Only:** All child/family profiles, your Admin PIN (stored as a SHA-256 hash), game high scores, mute preference, and cached route progress are stored **strictly in your web browser's `localStorage`** on each device and are **never transmitted to or stored on any external server**.

## Screenshots

| Live Santa Map & Radio | Nice List Lookup | Nice List Results & Barometer |
| :---: | :---: | :---: |
| ![Live Santa Map](assets/screenshots/01-main-page.png) | ![Nice List Lookup](assets/screenshots/02-naughty-list.png) | ![Nice List Results](assets/screenshots/03-naughty-list-results.png) |

| Santa's Area (Admin) | Setup QR Code Sync |
| :---: | :---: |
| ![Santa's Area Admin](assets/screenshots/04-admin-page.png) | ![Setup QR Code](assets/screenshots/05-admin-page-qr-code.png) |

## Quick Setup Across Devices (QR Code)
Instead of typing child profiles on every phone or tablet, you can configure them once and copy them to another device in seconds:
1. On your first device, open **Santa's Area** and add your child/family profiles.
2. Tap **📱 Show Setup QR Code** to display a QR code containing all saved profiles and your Admin PIN hash.
3. On the second phone or tablet, open **Santa's Area** and tap **📷 Scan Setup QR**.
4. Point the camera at the QR code — all profiles and the PIN are imported automatically into that device's `localStorage`.

## Installing on Tablets & Phones
### iPadOS / iOS (Safari)
1. Open [http://stephenford.org/santa-tracker/](http://stephenford.org/santa-tracker/) in **Safari**.
2. Tap the **Share** button (square with upward arrow).
3. Tap **Add to Home Screen** and confirm.

### Android (Chrome)
1. Open [http://stephenford.org/santa-tracker/](http://stephenford.org/santa-tracker/) in **Chrome**.
2. Tap the **⋮** menu (or the install banner) and select **Install app** / **Add to Home screen**.

## Accessing Santa's Area (Hidden Admin Portal)
- **5 rapid taps** or a **3-second press-and-hold** on the **North Pole emblem** (top-left) opens **Santa's Area**.
- On first open, enter a **4+ digit PIN** to set your Admin PIN (stored as a SHA-256 hash in `localStorage`).

## Time Override & Preview
- Inside **Santa's Area → Time & Simulation Override**, choose:
  - **Live UTC Clock** (default)
  - **Simulated Christmas Eve** (pick any date/time)
  - **Instant "Santa is Approaching!"** (sets simulated time to 15 minutes before the active child's city, triggering Bedtime Mode)
- Use **Preview** next to any profile to jump straight to their Nice List card.

## JSON Backup & Restore Between Tablets
- Use **Export JSON** in Santa's Area to download `santa-tracker-backup.json`.
- On another tablet, open Santa's Area and use **Import JSON** to restore all profiles, PIN, and high scores.

## Troubleshooting Service Worker Cache Refreshes
- The PWA checks for updates automatically on launch, every 60 seconds, and when returning to the foreground.
- If an update does not appear immediately, close all open tabs of the app and reopen, or unregister the Service Worker in browser DevTools → **Application → Service Workers**.
