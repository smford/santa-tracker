import {
  loadState,
  saveState,
  resetState,
  sha256,
  exportStateJson,
  importStateJson
} from './storage.js';
import { SantaMap, computeSantaState } from './map.js';
import { initChimneyDrop } from './games/chimney-drop.js';
import { initSignalDecoder } from './games/signal-decoder.js';
import { initAirTraffic } from './games/air-traffic.js';
import { initSnackCatch } from './games/snack-catch.js';

let state = loadState();
let routeData = { stops: [] };
let santaMap = null;
let matchedProfile = null;
let audioCtx = null;

function unlockAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function playTone(freq = 440, duration = 0.12, type = 'sine') {
  if (state.muted) return;
  unlockAudio();
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function getEffectiveNowMs() {
  if (state.timeOverride.mode === 'simulated' && state.timeOverride.simulatedIso) {
    const parsed = Date.parse(state.timeOverride.simulatedIso);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (state.timeOverride.mode === 'approaching') {
    const targetCity = matchedProfile?.city || state.profiles[0]?.city || 'London';
    const stop = routeData.stops.find((s) => s.city.toLowerCase() === targetCity.toLowerCase());
    if (stop) return Date.parse(stop.utcTime) - 15 * 60 * 1000;
  }
  return Date.now();
}

function formatEta(targetCity, nowMs) {
  if (!targetCity) return 'Check Nice List';
  const stop = routeData.stops.find((s) => s.city.toLowerCase() === targetCity.toLowerCase());
  if (!stop) return 'On Santa’s Radar';
  const diffMin = Math.round((Date.parse(stop.utcTime) - nowMs) / 60000);
  if (diffMin <= 0) return 'Visited! 🎁';
  if (diffMin < 60) return `${diffMin} min`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${hrs}h ${mins}m`;
}

function updateTelemetry() {
  const nowMs = getEffectiveNowMs();
  const utcStr = new Date(nowMs).toUTCString().replace('GMT', 'UTC');
  document.getElementById('utc-clock').textContent = utcStr;

  const info = computeSantaState(routeData, nowMs, state.routeProgress);
  santaMap.update(info.lat, info.lng, info.trailCoords, {
    preLondonCoords: info.preLondonCoords,
    postLondonCoords: info.postLondonCoords,
    diarrheaEnabled: state.diarrheaTrail
  });

  document.getElementById('tel-location').textContent = `${info.currentStop.city}, ${info.currentStop.country}`;
  document.getElementById('tel-next').textContent = `${info.nextStop.city}, ${info.nextStop.country}`;
  document.getElementById('tel-presents').textContent = info.presentsDelivered.toLocaleString();

  const activeCity = matchedProfile?.city || state.profiles[0]?.city;
  const etaText = formatEta(activeCity, nowMs);
  document.getElementById('tel-eta').textContent = etaText;

  // Bedtime mode check (< 30 mins)
  const banner = document.getElementById('bedtime-banner');
  const stop = activeCity
    ? routeData.stops.find((s) => s.city.toLowerCase() === activeCity.toLowerCase())
    : null;
  const diffMin = stop ? Math.round((Date.parse(stop.utcTime) - nowMs) / 60000) : 999;
  if (state.timeOverride.mode === 'approaching' || (diffMin > 0 && diffMin <= 30)) {
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  // Dispatch log (last 4 visited stops)
  const logEl = document.getElementById('dispatch-log');
  const recent = info.visitedStops.slice(-4).reverse();
  logEl.innerHTML = recent
    .map((s) => `<li><strong>${s.city}:</strong> ${s.dispatch}</li>`)
    .join('');

  state.routeProgress = {
    lastTimestamp: nowMs,
    presentsDelivered: info.presentsDelivered,
    visitedStopIds: info.visitedStops.map((s) => s.id),
    lastLat: info.lat,
    lastLng: info.lng
  };
  saveState(state);
}

function initRadioBanner() {
  const radioEl = document.getElementById('radio-text');
  if (!radioEl) return;
  const lines = [
    'Elf Barnaby: "Santa, Dasher is trying to race a 747 again!"',
    'Santa: "Copy that, Barnaby! Tell him we only race shooting stars tonight. Ho ho!"',
    'Elf Tinsel: "Workshop 4 reports a minor glitter-glue jam. Send backup marshmallows!"',
    'Santa: "Rudolph’s nose is at 110% brightness — seagulls think it’s a lighthouse!"',
    'Elf Pip: "Reminder: Do NOT eat the yellow snow-cones near Reindeer Barn 2."',
    'Santa: "Just sampled a mince pie in sector 7. 10/10, flaky crust, zero crumbs left."',
    'Elf Sprout: "Air-traffic radar shows 340% more cookies left out than last year!"',
    'Santa: "Blitzen just sneezed and boosted us to Mach 4.5! Hang onto your hats, elves!"',
    'Elf Cocoa: "Hot chocolate reserves holding steady at 400 gallons. Marshmallow level: critical."',
    'Santa: "Checking the Nice List twice... yep, everyone here is looking sparkling!"',
    'Elf Jingle: "Comet just tried to parallel park the sleigh on a trampoline. 10/10 bounce."',
    'Santa: "Who packed 400 squeaky rubber ducks in Sack #3?! Every bump sounds like a pond!"',
    'Elf Twinkle: "North Pole Weather reports 100% chance of glitter flurries over Sector 9."',
    'Santa: "Cupid insists we stop for carrot sticks. Honestly, the crunching is deafening on comms."',
    'Elf Waffles: "Just discovered Vixen has been sneaking gingerbread cookies out of the glovebox!"',
    'Santa: "Chimney #42,819 had a plate of warm brownies. Best. Pitstop. Ever."',
    'Elf Zippy: "Santa, your beard is blocking the rear-view mirror again!"',
    'Santa: "Ho ho! Tell the wrapping department to ease up on the tape — I nearly needed a crowbar!"',
    'Elf Noodle: "Breaking news: Snowman security guard melted slightly from laughing at a dad joke."',
    'Santa: "Turbo-carrots engaged! Next stop coming up faster than you can say Ho-Ho-Ho!"'
  ];
  let idx = 0;
  radioEl.textContent = lines[idx];
  setInterval(() => {
    idx = (idx + 1) % lines.length;
    radioEl.textContent = lines[idx];
  }, 8000);
}

function initSnow() {
  const canvas = document.getElementById('snow-canvas');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  let flakes = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    flakes = Array.from({ length: 70 }, () => {
      const depth = 0.5 + Math.random() * 1.2;
      return {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: (1.2 + Math.random() * 3.2) * depth,
        vy: (0.35 + Math.random() * 0.9) * depth,
        vx: (Math.random() - 0.5) * 0.35,
        alpha: 0.3 + Math.random() * 0.55
      };
    });
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const f of flakes) {
      f.y += f.vy;
      f.x += f.vx;
      if (f.y > canvas.height) {
        f.y = -6;
        f.x = Math.random() * canvas.width;
      }
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  resize();
  tick();
}

function calcAge(dobStr) {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

function getNicenessLabel(score) {
  if (score >= 95) return `${score}% — Sparkling Nice! 🌟`;
  if (score >= 80) return `${score}% — Mostly Nice (Pinch of Cheekiness!) 🍪`;
  if (score >= 60) return `${score}% — Playfully Cheeky (Extra Cookies!) 😜`;
  return `${score}% — Santa's Secret Rascal! 🎅`;
}

function renderLookupMatch(profile) {
  const resultEl = document.getElementById('lookup-result');
  const age = calcAge(profile.dob);
  const eta = formatEta(profile.city, getEffectiveNowMs());
  const details = [];
  if (profile.favouriteToy) details.push(`🎁 Toy on Elf Radar: <strong>${profile.favouriteToy}</strong>`);
  if (profile.favouriteMusician) details.push(`🎵 Workshop Soundtrack: <strong>${profile.favouriteMusician}</strong>`);
  const food = profile.favouriteFood || profile.favouriteSport;
  if (food) details.push(`🍕 Favourite Festive Fuel: <strong>${food}</strong>`);
  if (profile.favouriteTrait) details.push(`🌟 Special Elf Trait: <strong>${profile.favouriteTrait}</strong>`);
  if (profile.customNote) details.push(`📝 Elf Note: <em>${profile.customNote}</em>`);

  const niceScore = typeof profile.niceness === 'number'
    ? Math.max(0, Math.min(100, profile.niceness))
    : 95;
  const niceLabel = getNicenessLabel(niceScore);
  resultEl.innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px;">
      <img src="./assets/illustrations/nice-seal.svg" alt="Certified Nice List Seal" width="64" height="64">
      <div>
        <span class="nice-badge">✅ Official Nice List Certified</span>
        <h3 style="margin:4px 0 0;">${profile.firstName} ${profile.lastInitial}. ${age !== null ? `(Age ${age})` : ''}</h3>
      </div>
    </div>
    <div class="nice-meter-box">
      <div class="nice-meter-header">
        <span>😇 Naughty-or-Nice Barometer</span>
        <strong>${niceLabel}</strong>
      </div>
      <div class="nice-meter-track">
        <div class="nice-meter-marker" style="left: ${niceScore}%;">⭐</div>
      </div>
      <div class="nice-meter-labels">
        <span>😈 Naughty</span>
        <span>😏 Cheeky</span>
        <span>😇 Nice!</span>
      </div>
    </div>
    <p><strong>City:</strong> ${profile.city} • <strong>Santa ETA:</strong> ${eta}</p>
    ${details.map((d) => `<p>${d}</p>`).join('')}
  `;
  resultEl.classList.remove('hidden');
}

function initLookup() {
  const form = document.getElementById('lookup-form');
  const scanning = document.getElementById('lookup-scanning');
  const scanText = document.getElementById('scan-status-text');
  const resultEl = document.getElementById('lookup-result');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    unlockAudio();
    const first = document.getElementById('lookup-first').value.trim().toLowerCase();
    const last = document.getElementById('lookup-last').value.trim().toLowerCase();
    const city = document.getElementById('lookup-city').value.trim().toLowerCase();

    resultEl.classList.add('hidden');
    scanning.classList.remove('hidden');

    const steps = [
      'Connecting to North Pole Satellite…',
      'Decrypting Nice List Ledger…',
      'Matching Elf Workshop Notes…'
    ];
    for (const msg of steps) {
      scanText.textContent = msg;
      playTone(540, 0.08, 'sine');
      await new Promise((r) => setTimeout(r, 1100));
    }

    scanning.classList.add('hidden');
    const found = state.profiles.find(
      (p) =>
        p.firstName.trim().toLowerCase() === first &&
        p.lastInitial.trim().toLowerCase() === last &&
        p.city.trim().toLowerCase() === city
    );

    if (found) {
      matchedProfile = found;
      playTone(784, 0.18, 'triangle');
      renderLookupMatch(found);
      updateTelemetry();
    } else {
      playTone(280, 0.15, 'sine');
      resultEl.innerHTML = `
        <h3>🔒 North Pole Household Privacy</h3>
        <p><strong>You only have access to family in your household!</strong></p>
        <p class="muted">We couldn't find <strong>${first} ${last}.</strong> in <strong>${city}</strong> on this device's household Nice List.</p>
      `;
      resultEl.classList.remove('hidden');
    }
  });
}

function initAdmin() {
  const modal = document.getElementById('admin-modal');
  const closeBtn = document.getElementById('admin-close');
  const pinGate = document.getElementById('admin-pin-gate');
  const adminBody = document.getElementById('admin-body');
  const pinPrompt = document.getElementById('pin-prompt-text');
  const pinForm = document.getElementById('pin-form');
  const pinInput = document.getElementById('pin-input');
  const pinError = document.getElementById('pin-error');

  let tapCount = 0;
  let tapTimer = null;
  let holdTimer = null;

  function openAdmin() {
    modal.classList.remove('hidden');
    pinGate.classList.remove('hidden');
    adminBody.classList.add('hidden');
    pinError.classList.add('hidden');
    pinInput.value = '';
    pinPrompt.textContent = state.pinHash
      ? 'Enter your Admin PIN to unlock Santa’s Area.'
      : 'First-run setup: Create a 4+ digit Admin PIN.';
  }

  function bindSecretTrigger(el) {
    if (!el) return;
    el.addEventListener('click', () => {
      tapCount++;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => { tapCount = 0; }, 1200);
      if (tapCount >= 5) {
        tapCount = 0;
        openAdmin();
      }
    });
    el.addEventListener('pointerdown', () => {
      holdTimer = setTimeout(openAdmin, 3000);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => {
      el.addEventListener(ev, () => clearTimeout(holdTimer));
    });
  }

  bindSecretTrigger(document.getElementById('north-pole-emblem'));

  closeBtn.addEventListener('click', () => modal.classList.add('hidden'));

  pinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = pinInput.value.trim();
    if (val.length < 4) return;
    const hash = await sha256(val);
    if (!state.pinHash) {
      state.pinHash = hash;
      saveState(state);
    } else if (hash !== state.pinHash) {
      pinError.textContent = 'Incorrect PIN. Try again.';
      pinError.classList.remove('hidden');
      return;
    }
    pinGate.classList.add('hidden');
    adminBody.classList.remove('hidden');
    renderAdminProfiles();
  });

  // Time Override
  const timeModeEl = document.getElementById('admin-time-mode');
  const simTimeEl = document.getElementById('admin-sim-time');
  timeModeEl.value = state.timeOverride.mode;
  simTimeEl.classList.toggle('hidden', timeModeEl.value !== 'simulated');
  timeModeEl.addEventListener('change', () => {
    simTimeEl.classList.toggle('hidden', timeModeEl.value !== 'simulated');
  });

  document.getElementById('btn-save-time').addEventListener('click', () => {
    state.timeOverride.mode = timeModeEl.value;
    if (simTimeEl.value) {
      state.timeOverride.simulatedIso = new Date(simTimeEl.value).toISOString();
    }
    saveState(state);
    updateTelemetry();
  });

  // Profiles CRUD
  const profForm = document.getElementById('profile-form');
  const profList = document.getElementById('admin-profile-list');

  function renderAdminProfiles() {
    if (state.profiles.length === 0) {
      profList.innerHTML = '<p class="muted">No child profiles yet.</p>';
    } else {
      profList.innerHTML = state.profiles
        .map(
          (p) => `
      <div class="profile-item">
        <div><strong>${p.firstName} ${p.lastInitial}.</strong> — ${p.city}</div>
        <div class="row-wrap">
          <button type="button" class="secondary-btn" data-preview="${p.id}">Preview</button>
          <button type="button" class="secondary-btn" data-edit="${p.id}">Edit</button>
          <button type="button" class="danger-btn" data-del="${p.id}">Delete</button>
        </div>
      </div>`
        )
        .join('');
    }
    if (typeof renderSetupQr === 'function' && !qrPanel.classList.contains('hidden') && !qrOutput.classList.contains('hidden')) {
      renderSetupQr();
    }
  }

  profList.addEventListener('click', (e) => {
    const previewId = e.target.dataset.preview;
    const editId = e.target.dataset.edit;
    const delId = e.target.dataset.del;

    if (previewId) {
      const p = state.profiles.find((x) => x.id === previewId);
      if (p) {
        matchedProfile = p;
        renderLookupMatch(p);
        modal.classList.add('hidden');
        document.querySelector('[data-tab="lookup"]').click();
      }
    } else if (editId) {
      const p = state.profiles.find((x) => x.id === editId);
      if (p) {
        document.getElementById('prof-id').value = p.id;
        document.getElementById('prof-first').value = p.firstName;
        document.getElementById('prof-last').value = p.lastInitial;
        document.getElementById('prof-dob').value = p.dob || '';
        document.getElementById('prof-city').value = p.city;
        document.getElementById('prof-toy').value = p.favouriteToy || '';
        document.getElementById('prof-musician').value = p.favouriteMusician || '';
        document.getElementById('prof-food').value = p.favouriteFood || p.favouriteSport || '';
        document.getElementById('prof-trait').value = p.favouriteTrait || '';
        document.getElementById('prof-niceness').value = typeof p.niceness === 'number' ? p.niceness : 95;
        document.getElementById('prof-note').value = p.customNote || '';
      }
    } else if (delId) {
      state.profiles = state.profiles.filter((x) => x.id !== delId);
      saveState(state);
      renderAdminProfiles();
    }
  });

  profForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('prof-id').value || crypto.randomUUID();
    const profile = {
      id,
      firstName: document.getElementById('prof-first').value.trim(),
      lastInitial: document.getElementById('prof-last').value.trim(),
      dob: document.getElementById('prof-dob').value,
      city: document.getElementById('prof-city').value.trim(),
      favouriteToy: document.getElementById('prof-toy').value.trim(),
      favouriteMusician: document.getElementById('prof-musician').value.trim(),
      favouriteFood: document.getElementById('prof-food').value.trim(),
      favouriteTrait: document.getElementById('prof-trait').value.trim(),
      niceness: Math.max(0, Math.min(100, Number(document.getElementById('prof-niceness').value || 95))),
      customNote: document.getElementById('prof-note').value.trim()
    };
    const idx = state.profiles.findIndex((x) => x.id === id);
    if (idx >= 0) state.profiles[idx] = profile;
    else state.profiles.push(profile);
    saveState(state);
    profForm.reset();
    document.getElementById('prof-id').value = '';
    document.getElementById('prof-niceness').value = 95;
    renderAdminProfiles();
  });

  document.getElementById('btn-profile-clear').addEventListener('click', () => {
    profForm.reset();
    document.getElementById('prof-id').value = '';
    document.getElementById('prof-niceness').value = 95;
  });

  // QR Code Export & Ingest
  const qrPanel = document.getElementById('qr-panel');
  const qrOutput = document.getElementById('qr-output');
  const qrVideo = document.getElementById('qr-video');
  const qrStatus = document.getElementById('qr-status');
  let qrStream = null;
  let qrScanRaf = null;

  function stopQrScanner() {
    if (qrScanRaf) {
      cancelAnimationFrame(qrScanRaf);
      qrScanRaf = null;
    }
    if (qrStream) {
      qrStream.getTracks().forEach((t) => t.stop());
      qrStream = null;
    }
    qrVideo.srcObject = null;
    qrVideo.classList.add('hidden');
  }

  closeBtn.addEventListener('click', stopQrScanner);
  document.getElementById('btn-qr-close').addEventListener('click', () => {
    stopQrScanner();
    qrPanel.classList.add('hidden');
  });

  function renderSetupQr() {
    stopQrScanner();
    qrPanel.classList.remove('hidden');
    qrOutput.classList.remove('hidden');
    qrOutput.innerHTML = '';

    const payload = JSON.stringify({
      pinHash: state.pinHash,
      profiles: state.profiles
    });

    if (typeof window.qrcode === 'function') {
      try {
        const qr = window.qrcode(0, 'L');
        qr.addData(payload);
        qr.make();
        qrOutput.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2 });
        qrStatus.textContent = `Scan this QR on another tablet to copy ${state.profiles.length} profile(s) and your PIN.`;
        return;
      } catch {
        // Fall through if payload exceeds QR capacity
      }
    }
    qrStatus.textContent = 'QR library unavailable or data too large — use Export JSON instead.';
  }

  document.getElementById('btn-qr-show').addEventListener('click', renderSetupQr);

  document.getElementById('btn-qr-scan').addEventListener('click', async () => {
    stopQrScanner();
    qrPanel.classList.remove('hidden');
    qrOutput.classList.add('hidden');

    if (!navigator.mediaDevices?.getUserMedia) {
      qrStatus.textContent = 'Camera access requires HTTPS or a supported browser. Use Import JSON instead.';
      return;
    }

    try {
      qrStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      qrVideo.srcObject = qrStream;
      await qrVideo.play();
      qrVideo.classList.remove('hidden');
      qrStatus.textContent = 'Point camera at the Santa Tracker Setup QR code…';

      const scanCanvas = document.createElement('canvas');
      const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

      const tickScan = () => {
        if (!qrStream) return;
        if (qrVideo.readyState === qrVideo.HAVE_ENOUGH_DATA && typeof window.jsQR === 'function') {
          scanCanvas.width = qrVideo.videoWidth;
          scanCanvas.height = qrVideo.videoHeight;
          scanCtx.drawImage(qrVideo, 0, 0, scanCanvas.width, scanCanvas.height);
          const imgData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
          const code = window.jsQR(imgData.data, imgData.width, imgData.height);
          if (code && code.data) {
            try {
              const parsed = JSON.parse(code.data);
              if (Array.isArray(parsed.profiles)) {
                state.profiles = parsed.profiles;
                if (parsed.pinHash) state.pinHash = parsed.pinHash;
                saveState(state);
                renderAdminProfiles();
                updateTelemetry();
                stopQrScanner();
                qrStatus.textContent = `✅ Imported ${state.profiles.length} child profile(s) from QR code!`;
                return;
              }
            } catch {
              // Not a valid Santa Tracker QR yet; keep scanning
            }
          }
        }
        qrScanRaf = requestAnimationFrame(tickScan);
      };
      qrScanRaf = requestAnimationFrame(tickScan);
    } catch {
      qrStatus.textContent = 'Camera permission denied or unavailable. Use Import JSON instead.';
    }
  });

  // Export / Import / Reset
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([exportStateJson(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'santa-tracker-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      state = importStateJson(text);
      renderAdminProfiles();
      updateTelemetry();
    } catch {
      alert('Invalid JSON backup file.');
    }
  });

  document.getElementById('btn-force-update').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '⏳ Updating…';
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Proceed with cache-busted reload even if SW/cache APIs partially fail
    }
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  });

  document.getElementById('btn-reset-app').addEventListener('click', () => {
    if (confirm('Reset all profiles, PIN, and scores?')) {
      state = resetState();
      matchedProfile = null;
      modal.classList.add('hidden');
      updateTelemetry();
    }
  });
}

async function bootstrap() {
  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        setInterval(() => reg.update().catch(() => {}), 60000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  }

  // Mute toggle
  const muteBtn = document.getElementById('mute-toggle');
  const muteIcon = document.getElementById('mute-icon');
  const muteLabel = document.getElementById('mute-label');
  const syncMuteUI = () => {
    muteIcon.textContent = state.muted ? '🔇' : '🔊';
    muteLabel.textContent = state.muted ? 'Muted' : 'Sound On';
  };
  syncMuteUI();
  muteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    saveState(state);
    syncMuteUI();
    if (!state.muted) unlockAudio();
  });

  // Diarrhea trail toggle
  const diarrheaBtn = document.getElementById('diarrhea-toggle');
  const syncDiarrheaUI = () => {
    if (!diarrheaBtn) return;
    const on = Boolean(state.diarrheaTrail);
    diarrheaBtn.textContent = on ? '💩 Diarrhea Trail: ON' : '💩 Diarrhea Trail: OFF';
    diarrheaBtn.setAttribute('aria-pressed', String(on));
    diarrheaBtn.classList.toggle('is-off', !on);
  };
  syncDiarrheaUI();
  if (diarrheaBtn) {
    diarrheaBtn.addEventListener('click', () => {
      state.diarrheaTrail = !state.diarrheaTrail;
      saveState(state);
      syncDiarrheaUI();
      updateTelemetry();
    });
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  document.querySelectorAll('.arcade-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.arcade-tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.game-container').forEach((g) => g.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`game-${btn.dataset.game}`).classList.add('active');
    });
  });

  // Load route
  try {
    const res = await fetch('./src/data/route.json');
    routeData = await res.json();
  } catch {
    routeData = { stops: [] };
  }

  santaMap = new SantaMap('santa-map', 'offline-radar-badge');
  santaMap.init(routeData.stops);
  updateTelemetry();
  setInterval(updateTelemetry, 1000);

  initSnow();
  initRadioBanner();
  initLookup();
  initAdmin();

  initChimneyDrop({
    canvasId: 'canvas-chimney',
    startBtnId: 'btn-chimney-start',
    dropBtnId: 'btn-chimney-drop',
    bestElId: 'score-chimney-best',
    playTone,
    getBestScore: () => state.scores.chimneyDrop,
    onBestScore: (s) => { state.scores.chimneyDrop = s; saveState(state); },
    getFavouriteToy: () => matchedProfile?.favouriteToy || state.profiles[0]?.favouriteToy || ''
  });

  initSignalDecoder({
    startBtnId: 'btn-decoder-start',
    statusId: 'decoder-status',
    padsContainerId: 'decoder-pads',
    bestElId: 'score-decoder-best',
    playTone,
    getBestScore: () => state.scores.signalDecoder,
    onBestScore: (s) => { state.scores.signalDecoder = s; saveState(state); }
  });

  initAirTraffic({
    canvasId: 'canvas-atc',
    startBtnId: 'btn-atc-start',
    hudId: 'atc-hud',
    bestElId: 'score-atc-best',
    playTone,
    getBestScore: () => state.scores.airTraffic,
    onBestScore: (s) => { state.scores.airTraffic = s; saveState(state); }
  });

  initSnackCatch({
    canvasId: 'canvas-snack',
    startBtnId: 'btn-snack-start',
    feedBtnId: 'btn-snack-feed',
    hudId: 'snack-hud',
    bestElId: 'score-snack-best',
    playTone,
    getBestScore: () => state.scores.snackCatch || 0,
    onBestScore: (s) => { state.scores.snackCatch = s; saveState(state); },
    getChildName: () => matchedProfile?.firstName || state.profiles[0]?.firstName || ''
  });
}

bootstrap();
