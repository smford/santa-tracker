const COLORS = ['#e63946', '#ffd97d', '#2a9d8f'];

export function initAirTraffic({ canvasId, startBtnId, hudId, bestElId, playTone, onBestScore, getBestScore }) {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext('2d');
  const startBtn = document.getElementById(startBtnId);
  const hudEl = document.getElementById(hudId);
  const bestEl = document.getElementById(bestElId);

  bestEl.textContent = String(getBestScore());

  const pads = [
    { x: 640, y: 90, color: COLORS[0], r: 26 },
    { x: 640, y: 210, color: COLORS[1], r: 26 },
    { x: 640, y: 330, color: COLORS[2], r: 26 }
  ];

  let sleighs = [];
  let activeSleigh = null;
  let running = false;
  let landed = 0;
  let spawnTimer = 0;
  let rafId = null;

  function spawnSleigh() {
    const colorIdx = Math.floor(Math.random() * COLORS.length);
    sleighs.push({
      x: 36,
      y: 60 + Math.random() * (canvas.height - 120),
      colorIdx,
      color: COLORS[colorIdx],
      path: [],
      speed: 1.45
    });
  }

  function reset() {
    sleighs = [];
    activeSleigh = null;
    landed = 0;
    spawnTimer = 0;
    hudEl.textContent = 'Landed: 0';
    spawnSleigh();
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!running) return;
    e.preventDefault();
    const pos = getPos(e);
    activeSleigh = sleighs.find((s) => Math.hypot(s.x - pos.x, s.y - pos.y) < 32) || null;
    if (activeSleigh) {
      activeSleigh.path = [pos];
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!running || !activeSleigh) return;
    e.preventDefault();
    const pos = getPos(e);
    const last = activeSleigh.path[activeSleigh.path.length - 1];
    if (!last || Math.hypot(pos.x - last.x, pos.y - last.y) > 10) {
      activeSleigh.path.push(pos);
    }
  });

  window.addEventListener('pointerup', () => {
    activeSleigh = null;
  });

  function step() {
    if (!running) return;
    spawnTimer++;
    if (spawnTimer > 150 && sleighs.length < 5) {
      spawnSleigh();
      spawnTimer = 0;
    }

    for (let i = sleighs.length - 1; i >= 0; i--) {
      const s = sleighs[i];
      if (s.path.length > 0) {
        const target = s.path[0];
        const dx = target.x - s.x;
        const dy = target.y - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          s.path.shift();
        } else {
          s.x += (dx / dist) * s.speed;
          s.y += (dy / dist) * s.speed;
        }
      } else {
        s.x += s.speed * 0.65;
      }

      const pad = pads[s.colorIdx];
      if (Math.hypot(s.x - pad.x, s.y - pad.y) < pad.r) {
        landed++;
        hudEl.textContent = `Landed: ${landed}`;
        playTone(680, 0.1, 'sine');
        if (landed > getBestScore()) {
          onBestScore(landed);
          bestEl.textContent = String(landed);
        }
        sleighs.splice(i, 1);
        continue;
      }

      if (s.x > canvas.width + 20 || s.y < -20 || s.y > canvas.height + 20) {
        sleighs.splice(i, 1);
      }
    }

    // Collision check
    for (let i = 0; i < sleighs.length; i++) {
      for (let j = i + 1; j < sleighs.length; j++) {
        if (Math.hypot(sleighs[i].x - sleighs[j].x, sleighs[i].y - sleighs[j].y) < 24) {
          running = false;
          playTone(140, 0.4, 'sawtooth');
          hudEl.textContent = `Collision! Final Landed: ${landed}`;
          draw();
          return;
        }
      }
    }

    draw();
    rafId = requestAnimationFrame(step);
  }

  function draw() {
    ctx.fillStyle = '#061021';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Candy-cane / Glowing Pads
    for (const p of pads) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = p.color + '44';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r - 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Sleighs & paths
    for (const s of sleighs) {
      if (s.path.length > 1) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        s.path.forEach((pt) => ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛷', s.x, s.y);
    }
  }

  startBtn.addEventListener('click', () => {
    if (rafId) cancelAnimationFrame(rafId);
    reset();
    running = true;
    step();
  });

  reset();
  draw();
}
