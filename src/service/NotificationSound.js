let audioCtx = null;
let lastPlayed = 0;

function getCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Warm-up: browser butuh gesture pertama sebelum audio boleh bunyi
if (typeof window !== "undefined") {
  const warmup = () => {
    getCtx();
    window.removeEventListener("pointerdown", warmup);
    window.removeEventListener("keydown", warmup);
  };
  window.addEventListener("pointerdown", warmup, { once: true });
  window.addEventListener("keydown", warmup, { once: true });
}

export function playNotificationSound() {
  const now = Date.now();
  if (now - lastPlayed < 1500) return; // throttle agar tidak beruntun
  lastPlayed = now;

  try {
    const ctx = getCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    // Dua nada naik-turun pendek (ding-dong)
    const notes = [
      { freq: 880, at: 0, dur: 0.14 },
      { freq: 660, at: 0.13, dur: 0.22 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = n.freq;
      const start = t0 + n.at;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur + 0.02);
    }
  } catch (e) {
    // diamkan — notifikasi tetap jalan tanpa suara
  }
}
