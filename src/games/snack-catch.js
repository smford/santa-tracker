export function initSnackCatch({ canvasId, startBtnId, feedBtnId, hudId, bestElId, playTone, onBestScore, getBestScore, getChildName }) {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext('2d');
  const startBtn = document.getElementById(startBtnId);
  const feedBtn = document.getElementById(feedBtnId);
  const hudEl = document.getElementById(hudId);
  const bestEl = document.getElementById(bestElId);

  bestEl.textContent = String(getBestScore());

  const CHARS = [
    { name: 'Elf', x: 110, snack: '🍬', treatName: 'Marshmallow', treatColor: '#fff0f5', pts: 10, speed: 2.3, bodyColor: '#2a9d8f' },
    { name: 'Reindeer', x: 275, snack: '🥕', treatName: 'Choco Drop', treatColor: '#6b3e26', pts: 15, speed: 3.1, bodyColor: '#a66a38' },
    { name: 'Snowman', x: 445, snack: '❄️', treatName: 'Peppermint', treatColor: '#72efdd', pts: 12, speed: 1.9, bodyColor: '#f8fafc', slow: true },
    { name: 'Gingerbread', x: 610, snack: '🍪', treatName: 'Gold Gumdrop', treatColor: '#ffd97d', pts: 30, speed: 2.6, bodyColor: '#c67d3b' }
  ];

  let running = false;
  let rafId = null;
  let score = 0;
  let combo = 0;
  let sugarRush = 0;
  let feverTimer = 0;
  let timeLeft = 45;
  let lastTick = 0;
  let bag = { x: 360, y: 368, w: 112, h: 40 };
  let charStates = [];
  let treats = [];
  let particles = [];
  let popups = [];

  function reset() {
    score = 0;
    combo = 0;
    sugarRush = 0;
    feverTimer = 0;
    timeLeft = 45;
    treats = [];
    particles = [];
    popups = [];
    bag.x = canvas.width / 2;
    charStates = CHARS.map((c, i) => ({
      ...c,
      y: 72,
      hungry: i % 2 === 0,
      hungerTimer: 40 + i * 35,
      chompTimer: 0,
      dropTimer: 0,
      wiggle: 0
    }));
    hudEl.textContent = 'Time: 45s | Score: 0';
  }

  function feedChar(c) {
    if (!running || !c.hungry) return;
    c.hungry = false;
    c.chompTimer = 24;
    c.dropTimer = 38;
    playTone(580, 0.08, 'triangle');
    setTimeout(() => playTone(740, 0.08, 'sine'), 70);
  }

  function spawnTreat(c, isFever = false) {
    const slowFactor = c.slow ? 0.85 : 1;
    treats.push({
      x: c.x + (Math.random() - 0.5) * 16,
      y: c.y + 34,
      vy: c.speed * slowFactor,
      color: isFever ? '#ffd97d' : c.treatColor,
      pts: isFever ? 25 : c.pts,
      r: isFever ? 13 : 11
    });
    // Cute cartoon plop/toot synth
    playTone(210, 0.09, 'sawtooth');
    setTimeout(() => playTone(165, 0.08, 'triangle'), 55);
    for (let i = 0; i < 6; i++) {
      particles.push({
        x: c.x,
        y: c.y + 32,
        vx: (Math.random() - 0.5) * 3,
        vy: Math.random() * 2,
        life: 20,
        color: '#ffffff'
      });
    }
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
    // Check if player tapped a character to feed
    if (pos.y < 140) {
      const hit = charStates.find((c) => Math.hypot(c.x - pos.x, c.y - pos.y) < 46);
      if (hit) feedChar(hit);
    } else {
      bag.x = Math.max(bag.w / 2, Math.min(canvas.width - bag.w / 2, pos.x));
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!running) return;
    e.preventDefault();
    const pos = getPos(e);
    bag.x = Math.max(bag.w / 2, Math.min(canvas.width - bag.w / 2, pos.x));
  });

  feedBtn.addEventListener('click', () => {
    if (!running) return;
    charStates.forEach((c) => {
      if (c.hungry) feedChar(c);
    });
  });

  function step(ts) {
    if (!running) return;
    if (!lastTick) lastTick = ts;
    if (ts - lastTick >= 1000) {
      timeLeft--;
      lastTick = ts;
      if (timeLeft <= 0) {
        running = false;
        playTone(440, 0.2, 'triangle');
        hudEl.textContent = `Time's Up! Final Score: ${score}`;
        draw();
        return;
      }
    }

    if (feverTimer > 0) {
      feverTimer--;
      if (feverTimer % 18 === 0) {
        const rc = charStates[Math.floor(Math.random() * charStates.length)];
        spawnTreat(rc, true);
      }
    }

    for (const c of charStates) {
      if (c.chompTimer > 0) {
        c.chompTimer--;
        c.wiggle = Math.sin(c.chompTimer * 0.8) * 5;
      } else {
        c.wiggle = 0;
      }

      if (c.dropTimer > 0) {
        c.dropTimer--;
        if (c.dropTimer === 0) {
          spawnTreat(c, false);
        }
      } else if (!c.hungry) {
        c.hungerTimer--;
        if (c.hungerTimer <= 0) {
          c.hungry = true;
          c.hungerTimer = 90 + Math.floor(Math.random() * 80);
        }
      }
    }

    for (let i = treats.length - 1; i >= 0; i--) {
      const t = treats[i];
      t.y += t.vy;

      // Catch check
      if (
        t.y >= bag.y - 12 &&
        t.y <= bag.y + 20 &&
        Math.abs(t.x - bag.x) <= bag.w / 2 + 8
      ) {
        combo++;
        const mult = Math.min(4, 1 + Math.floor(combo / 3));
        const pts = t.pts * mult;
        score += pts;
        sugarRush = Math.min(100, sugarRush + 14);
        if (sugarRush >= 100 && feverTimer === 0) {
          feverTimer = 180;
          sugarRush = 0;
          popups.push({ x: canvas.width / 2, y: 180, text: '✨ SUGAR RUSH! ✨', life: 55, color: '#ffd97d' });
        }
        popups.push({ x: t.x, y: bag.y - 18, text: `+${pts}${mult > 1 ? ` x${mult}` : ''}`, life: 36, color: '#ffd97d' });
        playTone(620 + combo * 25, 0.09, 'sine');
        for (let k = 0; k < 8; k++) {
          particles.push({
            x: t.x,
            y: bag.y,
            vx: (Math.random() - 0.5) * 5,
            vy: -Math.random() * 4,
            life: 24,
            color: t.color
          });
        }
        if (score > getBestScore()) {
          onBestScore(score);
          bestEl.textContent = String(score);
        }
        treats.splice(i, 1);
        continue;
      }

      if (t.y > canvas.height - 16) {
        combo = 0;
        treats.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 1.1;
      pop.life--;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    hudEl.textContent = `Time: ${timeLeft}s | Score: ${score} | Combo: x${Math.min(4, 1 + Math.floor(combo / 3))}`;
    draw();
    rafId = requestAnimationFrame(step);
  }

  function draw() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, feverTimer > 0 ? '#6a1b9a' : '#0f3460');
    grad.addColorStop(1, feverTimer > 0 ? '#c2185b' : '#1e6091');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Snowy ledge at top
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(0, 100, canvas.width, 16, 6);
    ctx.fill();

    // Characters with cute hats/antlers/scarves
    for (const c of charStates) {
      const cx = c.x + c.wiggle;
      ctx.fillStyle = c.bodyColor;
      ctx.beginPath();
      ctx.arc(cx, c.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffca28';
      ctx.lineWidth = 3;
      ctx.stroke();

      if (c.name === 'Elf') {
        ctx.fillStyle = '#e53935';
        ctx.beginPath();
        ctx.moveTo(cx - 18, c.y - 16);
        ctx.lineTo(cx, c.y - 42);
        ctx.lineTo(cx + 18, c.y - 16);
        ctx.fill();
      } else if (c.name === 'Reindeer') {
        ctx.strokeStyle = '#ffca28';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 10, c.y - 22);
        ctx.lineTo(cx - 18, c.y - 38);
        ctx.moveTo(cx + 10, c.y - 22);
        ctx.lineTo(cx + 18, c.y - 38);
        ctx.stroke();
      } else if (c.name === 'Snowman') {
        ctx.fillStyle = '#ff9800';
        ctx.beginPath();
        ctx.moveTo(cx, c.y);
        ctx.lineTo(cx + 12, c.y + 3);
        ctx.lineTo(cx, c.y + 6);
        ctx.fill();
      }

      // Rosy cheeks & eyes
      ctx.fillStyle = '#ff8a80';
      ctx.beginPath();
      ctx.arc(cx - 10, c.y + 4, 4, 0, Math.PI * 2);
      ctx.arc(cx + 10, c.y + 4, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx - 7, c.y - 5, 2.8, 0, Math.PI * 2);
      ctx.arc(cx + 7, c.y - 5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Thought bubble if hungry
      if (c.hungry) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + 28, c.y - 30, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.snack, cx + 28, c.y - 29);
      }
    }

    // Falling treats
    for (const t of treats) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Particles & popups
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pop of popups) {
      ctx.fillStyle = pop.color;
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
    }

    // Sweet Bag
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.roundRect(bag.x - bag.w / 2, bag.y - 10, bag.w, bag.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd97d';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    const childName = getChildName();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(childName ? `${childName}'s Bag` : 'Sweet Bag', bag.x, bag.y + 12);

    // Sugar Rush meter
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(16, 14, 140, 10);
    ctx.fillStyle = '#ffd97d';
    ctx.fillRect(16, 14, (140 * sugarRush) / 100, 10);
  }

  startBtn.addEventListener('click', () => {
    if (rafId) cancelAnimationFrame(rafId);
    reset();
    lastTick = 0;
    running = true;
    rafId = requestAnimationFrame(step);
  });

  reset();
  draw();
}
