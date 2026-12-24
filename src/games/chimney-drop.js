export function initChimneyDrop({ canvasId, startBtnId, dropBtnId, bestElId, playTone, onBestScore, getBestScore, getFavouriteToy }) {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext('2d');
  const startBtn = document.getElementById(startBtnId);
  const dropBtn = document.getElementById(dropBtnId);
  const bestEl = document.getElementById(bestElId);

  let running = false;
  let rafId = null;
  let score = 0;
  let combo = 0;
  let wind = 0.4;
  let sleigh = { x: 80, y: 58, vx: 3.2 };
  let parcels = [];
  let chimneys = [];
  let particles = [];
  let popups = [];
  let toast = '';
  let toastTimer = 0;

  const stars = Array.from({ length: 28 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * 230,
    r: 1 + Math.random() * 2
  }));

  bestEl.textContent = String(getBestScore());

  function spawnChimneys() {
    chimneys = [
      { x: 130, y: 300, w: 58, h: 100, houseColor: '#1e40af' },
      { x: 335, y: 285, w: 58, h: 115, houseColor: '#0f766e' },
      { x: 540, y: 305, w: 58, h: 95, houseColor: '#7c2d12' }
    ];
  }

  function reset() {
    score = 0;
    combo = 0;
    wind = (Math.random() - 0.5) * 1.4;
    sleigh = { x: 60, y: 58, vx: 3.2 };
    parcels = [];
    particles = [];
    popups = [];
    toast = '';
    toastTimer = 0;
    spawnChimneys();
  }

  function dropParcel() {
    if (!running) return;
    const isBonus = Math.random() < 0.25;
    parcels.push({
      x: sleigh.x + 24,
      y: sleigh.y + 18,
      vx: sleigh.vx * 0.35,
      vy: 1.5,
      bonus: isBonus,
      color: isBonus ? '#ffca28' : '#e53935',
      ribbon: isBonus ? '#e53935' : '#ffca28'
    });
    playTone(520, 0.08, 'triangle');
  }

  function step() {
    if (!running) return;

    sleigh.x += sleigh.vx;
    if (sleigh.x > canvas.width - 70 || sleigh.x < 10) {
      sleigh.vx *= -1;
    }

    for (let i = parcels.length - 1; i >= 0; i--) {
      const p = parcels[i];
      p.vx += wind * 0.03;
      p.vy += 0.16;
      p.x += p.vx;
      p.y += p.vy;

      let hit = false;
      for (const c of chimneys) {
        if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + 24) {
          combo += 1;
          const pts = (p.bonus ? 25 : 10) + combo * 2;
          score += pts;
          if (p.bonus) {
            const toy = getFavouriteToy() || 'Special Gift';
            toast = `Bonus ${toy}! +${pts}`;
            toastTimer = 70;
          } else {
            toast = `Combo x${combo}! +${pts}`;
            toastTimer = 45;
          }
          popups.push({ x: c.x + c.w / 2, y: c.y - 14, text: `+${pts}`, life: 36 });
          for (let k = 0; k < 12; k++) {
            particles.push({
              x: c.x + c.w / 2,
              y: c.y,
              vx: (Math.random() - 0.5) * 6,
              vy: -1 - Math.random() * 4,
              life: 26,
              color: k % 2 === 0 ? '#ffca28' : '#00a86b'
            });
          }
          playTone(660 + combo * 30, 0.12, 'sine');
          if (score > getBestScore()) {
            onBestScore(score);
            bestEl.textContent = String(score);
          }
          wind = (Math.random() - 0.5) * 1.6;
          hit = true;
          break;
        }
      }

      if (hit || p.y > canvas.height) {
        if (!hit) {
          combo = 0;
          playTone(180, 0.1, 'sawtooth');
        }
        parcels.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.12;
      pt.life--;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 1.1;
      popups[i].life--;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    draw();
    rafId = requestAnimationFrame(step);
  }

  function draw() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#0f3460');
    grad.addColorStop(1, '#1e6091');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Moon & stars
    ctx.fillStyle = '#fff59d';
    ctx.beginPath();
    ctx.arc(640, 56, 28, 0, Math.PI * 2);
    ctx.fill();
    for (const s of stars) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snow ground
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 368, canvas.width, 32);

    // Cozy Houses & Chimneys
    for (const c of chimneys) {
      ctx.fillStyle = c.houseColor;
      ctx.beginPath();
      ctx.roundRect(c.x - 22, c.y + 34, c.w + 44, c.h - 34, 8);
      ctx.fill();

      // Warm glowing windows
      ctx.fillStyle = '#ffca28';
      ctx.beginPath();
      ctx.roundRect(c.x - 10, c.y + 48, 18, 20, 4);
      ctx.roundRect(c.x + c.w - 8, c.y + 48, 18, 20, 4);
      ctx.fill();

      // Brick chimney + snow cap
      ctx.fillStyle = '#c62828';
      ctx.fillRect(c.x, c.y, c.w, 36);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(c.x - 6, c.y - 8, c.w + 12, 13, 6);
      ctx.fill();
    }

    // Sleigh
    ctx.font = '34px sans-serif';
    ctx.fillText('🛷', sleigh.x, sleigh.y);

    // Wrapped Gift Boxes
    for (const p of parcels) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(p.x - 11, p.y - 11, 22, 22, 4);
      ctx.fill();
      ctx.fillStyle = p.ribbon;
      ctx.fillRect(p.x - 2, p.y - 11, 4, 22);
      ctx.fillRect(p.x - 11, p.y - 2, 22, 4);
    }

    // Particles & popups
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pop of popups) {
      ctx.fillStyle = '#ffca28';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(pop.text, pop.x - 16, pop.y);
    }

    // HUD
    ctx.fillStyle = '#ffca28';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Score: ${score}  |  Combo: x${combo}`, 16, 28);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`Wind: ${wind > 0 ? '→' : '←'} ${Math.abs(wind).toFixed(1)}`, 16, 48);

    if (toastTimer > 0) {
      toastTimer--;
      ctx.fillStyle = '#72efdd';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(toast, canvas.width / 2 - 80, 32);
    }
  }

  startBtn.addEventListener('click', () => {
    if (rafId) cancelAnimationFrame(rafId);
    reset();
    running = true;
    step();
  });

  dropBtn.addEventListener('click', dropParcel);
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dropParcel();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && running) {
      e.preventDefault();
      dropParcel();
    }
  });

  reset();
  draw();
}
