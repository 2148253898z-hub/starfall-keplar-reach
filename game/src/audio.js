// Synthesised sound for STARFALL: no audio files, everything comes from WebAudio
// oscillators, so the game stays fully offline. Created on the first user gesture.
export function createAudio() {
  let context = null;
  let master = null;
  let thrustOsc = null;
  let thrustGain = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
      gain.gain.setValueAtTime(volume || 0.2, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + duration);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.35;
      if (muted) this.setThrust(false);
    },
    isMuted() {
      return muted;
    },
    setThrust(on) {
      if (!ensure() || muted) {
        if (thrustOsc && on === false) {
          try { thrustGain.gain.setTargetAtTime(0, context.currentTime, 0.05); } catch { /* ignore */ }
        }
        return;
      }
      try {
        if (on && !thrustOsc) {
          thrustOsc = context.createOscillator();
          thrustGain = context.createGain();
          thrustOsc.type = 'sawtooth';
          thrustOsc.frequency.value = 52;
          thrustGain.gain.value = 0.0;
          thrustGain.gain.setTargetAtTime(0.05, context.currentTime, 0.1);
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          thrustOsc.connect(filter);
          filter.connect(thrustGain);
          thrustGain.connect(master);
          thrustOsc.start();
        } else if (!on && thrustOsc) {
          thrustGain.gain.setTargetAtTime(0, context.currentTime, 0.08);
          const osc = thrustOsc;
          thrustOsc = null;
          thrustGain = null;
          window.setTimeout(() => { try { osc.stop(); } catch { /* ignore */ } }, 400);
        }
      } catch {
        // Sound is garnish.
      }
    },
    scanTick() {
      blip(880, 0.07, 'sine', 0.12);
    },
    surveyed() {
      blip(523, 0.16, 'triangle', 0.22);
      window.setTimeout(() => blip(784, 0.22, 'triangle', 0.22), 110);
    },
    relic() {
      [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => blip(f, 0.3, 'sine', 0.2), i * 120));
    },
    damage() {
      blip(140, 0.25, 'square', 0.18, 60);
    },
    pickup() {
      blip(660, 0.1, 'sine', 0.16, 990);
    },
    dock() {
      blip(392, 0.14, 'triangle', 0.2);
      window.setTimeout(() => blip(523, 0.2, 'triangle', 0.2), 120);
    },
    win() {
      [392, 523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => blip(f, 0.4, 'triangle', 0.2), i * 150));
    },
    lose() {
      [330, 262, 196, 131].forEach((f, i) => window.setTimeout(() => blip(f, 0.4, 'sawtooth', 0.14), i * 180));
    },
  };
}
