// Tiny procedural sound: every effect is a WebAudio oscillator, no files,
// no network. Sounds are optional — the game plays muted without them.
export function createAudio() {
  let ctx = null;
  let enabled = true;
  const ensure = () => {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const tone = (freq, durSec, type, gainValue, slideTo) => {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + durSec);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + durSec);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + durSec);
  };
  return {
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
    chop() { tone(180, 0.09, 'square', 0.08, 90); },
    pickup() { tone(660, 0.12, 'sine', 0.1, 990); },
    craft() { tone(330, 0.14, 'triangle', 0.12, 520); tone(520, 0.18, 'triangle', 0.1, 780); },
    eat() { tone(440, 0.1, 'sine', 0.09, 330); },
    hurt() { tone(140, 0.25, 'sawtooth', 0.14, 70); },
    wolfDie() { tone(220, 0.3, 'sawtooth', 0.1, 55); },
    wolfHowl() { tone(520, 0.7, 'sine', 0.05, 760); },
    fire() { tone(90, 0.2, 'sine', 0.05, 60); },
    denied() { tone(160, 0.12, 'square', 0.06, 120); },
  };
}
