// WebAudio synth: every sound is a coded oscillator envelope — scan ping,
// discovery chime, contract arpeggio, alarms, thrust rumble. 0 mutes.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let thrustNode = null;
  let thrustGain = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  }

  function tone(freqStart, freqEnd, seconds, type, volume, delay) {
    if (!ensureContext() || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume || 0.2, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    playScan() {
      tone(320, 1240, 0.55, 'sine', 0.22, 0);
      tone(640, 1860, 0.5, 'triangle', 0.08, 0.06);
    },
    playDiscovery() {
      tone(880, 880, 0.12, 'sine', 0.18, 0);
      tone(1318, 1318, 0.2, 'sine', 0.16, 0.09);
    },
    playContract() {
      tone(523, 523, 0.14, 'triangle', 0.2, 0);
      tone(659, 659, 0.14, 'triangle', 0.2, 0.11);
      tone(784, 784, 0.22, 'triangle', 0.22, 0.22);
      tone(1046, 1046, 0.3, 'sine', 0.16, 0.33);
    },
    playAlarm() {
      tone(196, 147, 0.3, 'sawtooth', 0.14, 0);
      tone(196, 147, 0.3, 'sawtooth', 0.14, 0.32);
    },
    playBlip() {
      tone(740, 990, 0.08, 'square', 0.07, 0);
    },
    playLand() {
      tone(180, 60, 0.45, 'sine', 0.28, 0);
      tone(90, 45, 0.5, 'triangle', 0.18, 0.05);
    },
    setThrust(on, boost) {
      if (!ensureContext() || muted) return;
      if (on && !thrustNode) {
        thrustNode = ctx.createOscillator();
        thrustGain = ctx.createGain();
        thrustNode.type = 'sawtooth';
        thrustNode.frequency.value = boost ? 84 : 62;
        thrustGain.gain.value = 0.0001;
        thrustGain.gain.exponentialRampToValueAtTime(boost ? 0.09 : 0.055, ctx.currentTime + 0.12);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        thrustNode.connect(filter);
        filter.connect(thrustGain);
        thrustGain.connect(master);
        thrustNode.start();
      } else if (!on && thrustNode) {
        const node = thrustNode;
        const gain = thrustGain;
        thrustNode = null;
        thrustGain = null;
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
        setTimeout(() => { try { node.stop(); } catch (e) { /* already stopped */ } }, 140);
      } else if (on && thrustNode) {
        thrustNode.frequency.value = boost ? 84 : 62;
      }
    },
  };
}
