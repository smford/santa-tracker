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
  let toast = '';
  let toastTimer = 0;

  bestEl.textContent = String(getBestScore());

  function spawnChimneys() {
    chimneys = [
      { x: 140, y: 310, w: 54, h: 90 },
      { x: 340, y: 295, w: 54, h: 105 },
      { x: 540, y: 315, w: 54, h: 85 }
    ];
  }

  function reset() {
    score = 0;
    combo = 0;
    wind = (Math.random() - 0.5) * 1.4;
    sleigh = { x: 60, y: 58, vx: 3.2 };
    parcels = [];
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
      bonus: isBonus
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

    draw();
    rafId = requestAnimationFrame(step);
  }

  function draw() {
    ctx.fillStyle = '#061021';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Snow ground
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 370, canvas.width, 30);

    // Cozy Houses & Chimneys
    for (const c of chimneys) {
      // House body
      ctx.fillStyle = '#1b3a6d';
      ctx.fillRect(c.x - 18, c.y + 34, c.w + 36, c.h - 34);
      // Warm yellow windows
      ctx.fillStyle = '#ffd97d';
      ctx.fillRect(c.x - 8, c.y + 48, 16, 18);
      ctx.fillRect(c.x + c.w - 8, c.y + 48, 16, 18);
      // Chimney
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(c.x, c.y, c.w, 36);
      // Snow cap
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(c.x - 5, c.y - 7, c.w + 10, 12, 6);
      ctx.fill();
    }

    // Sleigh
    ctx.font = '32px sans-serif';
    ctx.fillText('🛷', sleigh.x, sleigh.y);

    // Parcels
    for (const p of parcels) {
      ctx.font = p.bonus ? '24px sans-serif' : '20px sans-serif';
      ctx.fillText(p.bonus ? '🌟' : '🎁', p.x - 10, p.y);
    }

    // HUD
    ctx.fillStyle = '#ffd97d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Score: ${score}  |  Combo: x${combo}`, 16, 28);
    ctx.fillStyle = '#9fb3d1';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Wind: ${wind > 0 ? '→' : '←'} ${Math.abs(wind).toFixed(1)}`, 16, 48);

    if (toastTimer > 0) {
      toastTimer--;
      ctx.fillStyle = '#2a9d8f';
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
