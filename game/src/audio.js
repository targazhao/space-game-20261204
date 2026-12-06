// Sound, synthesized live with WebAudio — no audio files. A low engine hum while thrusting,
// short blips for scan, survey and pickups, a warning when fuel runs low, and a small fanfare
// for a completed mission. Nothing is created until the first user gesture calls ensure().
export function createAudio() {
  let context = null;
  let master = null;
  let hum = null;
  let humGain = null;
  let enabled = true;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.4;
      master.connect(context.destination);
    } catch {
      enabled = false;
      return false;
    }
    return true;
  }

  function blip(freq, duration, type, volume, slideTo) {
    if (!enabled || !ensure()) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
      gain.gain.setValueAtTime(volume || 0.2, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + duration + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    ensure,
    /** The rising ping of a scan pulse going out. */
    scan() {
      blip(520, 0.5, 'sine', 0.25, 1240);
    },
    /** A world revealed: a soft two-note answer. */
    reveal() {
      blip(660, 0.18, 'triangle', 0.2);
      setTimeout(() => blip(990, 0.3, 'triangle', 0.18), 110);
    },
    /** A survey lands: a short chime. */
    survey() {
      blip(740, 0.16, 'triangle', 0.22);
      setTimeout(() => blip(1108, 0.28, 'triangle', 0.2), 90);
    },
    /** A salvage pod picked up: a bright tick. */
    pickup() {
      blip(880, 0.12, 'square', 0.12, 1320);
    },
    /** A rock hit: a dull thud. */
    hit() {
      blip(120, 0.25, 'sawtooth', 0.25, 60);
    },
    /** Fuel low: two warning notes. */
    lowFuel() {
      blip(330, 0.2, 'square', 0.12);
      setTimeout(() => blip(330, 0.2, 'square', 0.12), 220);
    },
    /** Mission complete: a small rising fanfare. */
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        setTimeout(() => blip(freq, 0.35, 'triangle', 0.22), i * 130);
      });
    },
    /** The engine hum, on while thrusting and off otherwise. */
    setThrust(on) {
      if (!enabled || !ensure()) return;
      try {
        if (on && !hum) {
          hum = context.createOscillator();
          humGain = context.createGain();
          hum.type = 'sawtooth';
          hum.frequency.value = 52;
          humGain.gain.value = 0.0;
          hum.connect(humGain);
          humGain.connect(master);
          hum.start();
          humGain.gain.linearRampToValueAtTime(0.05, context.currentTime + 0.15);
        } else if (!on && hum) {
          const oldHum = hum;
          const oldGain = humGain;
          hum = null;
          humGain = null;
          oldGain.gain.linearRampToValueAtTime(0.0, context.currentTime + 0.12);
          setTimeout(() => {
            try { oldHum.stop(); } catch { /* already stopped */ }
          }, 200);
        }
      } catch {
        // Sound is garnish.
      }
    },
  };
}
