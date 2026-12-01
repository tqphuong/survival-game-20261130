// Ember Isle — sound. Every effect is a tiny synthesised blip from the
// WebAudio oscillator: no audio files, no network, nothing to download.
// The context is created on the first user gesture (browsers demand that).
window.EmberAudio = (function () {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.12, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch (e) {
      // Audio is decoration; a failure here must never break the game.
    }
  }

  return {
    unlock: unlock,
    toggleMute: function () {
      muted = !muted;
      return muted;
    },
    isMuted: function () {
      return muted;
    },
    gather: function () {
      tone(620, 0.09, 'triangle', 0.1, 880);
    },
    pickup: function () {
      tone(520, 0.08, 'sine', 0.1, 780);
      setTimeout(function () {
        tone(780, 0.1, 'sine', 0.08, 1040);
      }, 70);
    },
    craft: function () {
      tone(440, 0.12, 'square', 0.06, 660);
      setTimeout(function () {
        tone(660, 0.14, 'square', 0.05, 880);
      }, 90);
    },
    denied: function () {
      tone(180, 0.15, 'sawtooth', 0.06, 140);
    },
    fire: function () {
      tone(300, 0.25, 'sawtooth', 0.05, 90);
    },
    eat: function () {
      tone(500, 0.08, 'sine', 0.1, 700);
      setTimeout(function () {
        tone(640, 0.08, 'sine', 0.09, 820);
      }, 80);
    },
    hurt: function () {
      tone(160, 0.25, 'sawtooth', 0.14, 60);
    },
    growl: function () {
      tone(95, 0.7, 'sawtooth', 0.08, 55);
    },
    wolfFlee: function () {
      tone(700, 0.15, 'triangle', 0.09, 300);
    },
    win: function () {
      const notes = [523, 659, 784, 1046];
      notes.forEach(function (f, i) {
        setTimeout(function () {
          tone(f, 0.3, 'triangle', 0.11);
        }, i * 160);
      });
    },
    lose: function () {
      tone(330, 0.4, 'sawtooth', 0.08, 110);
    },
  };
})();
