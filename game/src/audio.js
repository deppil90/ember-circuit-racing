// Synthesised sound: no audio files, everything is built with WebAudio.
// Engine hum follows speed, the countdown beeps, laps chime, scrapes rasp.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();

      // Looping noise buffer for skids and off-track rumble.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 700;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.setValueAtTime(0.0001, t);
      gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch {
      // Sound is garnish; a blocked context must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    // Call every frame with the player's speed (0..1) and drift amount.
    updateEngine(speedRatio, drifting) {
      if (!ctx || muted) return;
      try {
        const freq = 55 + speedRatio * 165;
        engineOsc.frequency.value = freq;
        engineOsc2.frequency.value = freq * 1.5 + 3;
        engineGain.gain.value = 0.045 + speedRatio * 0.05;
        noiseGain.gain.value = drifting ? 0.06 : 0;
      } catch {
        // Ignore audio errors mid-frame.
      }
    },
    stopEngine() {
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
    },
    countdownBeep(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18);
    },
    lapChime() {
      beep(660, 0.12);
      beep(880, 0.18, 0.12);
    },
    finishFanfare() {
      beep(523, 0.15);
      beep(659, 0.15, 0.15);
      beep(784, 0.3, 0.3);
    },
    scrape() {
      beep(140, 0.12);
    },
  };
}
