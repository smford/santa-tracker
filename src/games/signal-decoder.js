const PAD_FREQS = [329.63, 440.0, 554.37, 659.25];

export function initSignalDecoder({ startBtnId, statusId, padsContainerId, bestElId, playTone, onBestScore, getBestScore }) {
  const startBtn = document.getElementById(startBtnId);
  const statusEl = document.getElementById(statusId);
  const pads = Array.from(document.querySelectorAll(`#${padsContainerId} .decoder-pad`));
  const bestEl = document.getElementById(bestElId);

  let sequence = [];
  let playerIdx = 0;
  let acceptInput = false;

  bestEl.textContent = String(getBestScore());

  function lightPad(idx, duration = 320) {
    const pad = pads[idx];
    if (!pad) return;
    pad.classList.add('lit');
    playTone(PAD_FREQS[idx], duration / 1000, 'sine');
    setTimeout(() => pad.classList.remove('lit'), duration);
  }

  async function playSequence() {
    acceptInput = false;
    statusEl.textContent = `Receiving Elf Signal (Level ${sequence.length})…`;
    for (const idx of sequence) {
      await new Promise((r) => setTimeout(r, 420));
      lightPad(idx, 280);
    }
    await new Promise((r) => setTimeout(r, 340));
    acceptInput = true;
    playerIdx = 0;
    statusEl.textContent = 'Your turn! Repeat the signal.';
  }

  function nextRound() {
    sequence.push(Math.floor(Math.random() * 4));
    playSequence();
  }

  startBtn.addEventListener('click', () => {
    sequence = [];
    nextRound();
  });

  pads.forEach((pad) => {
    pad.addEventListener('click', () => {
      if (!acceptInput) return;
      const idx = Number(pad.dataset.pad);
      lightPad(idx, 220);

      if (idx !== sequence[playerIdx]) {
        acceptInput = false;
        playTone(150, 0.35, 'sawtooth');
        statusEl.textContent = `Signal scrambled at Level ${sequence.length}! Press Start to retry.`;
        return;
      }

      playerIdx++;
      if (playerIdx >= sequence.length) {
        const level = sequence.length;
        if (level > getBestScore()) {
          onBestScore(level);
          bestEl.textContent = String(level);
        }
        acceptInput = false;
        statusEl.textContent = `Decoded Level ${level}!`;
        setTimeout(nextRound, 650);
      }
    });
  });
}
