// All sound is synthesised with WebAudio: a kick thump, a referee whistle
// and a crowd swell on a goal. No audio files, no network, nothing to load.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, slideTo) {
    const audio = ensure();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    kick() { tone(150, 0.09, 'sine', 0.25, 55); },
    pass() { tone(420, 0.06, 'triangle', 0.12, 300); },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.06);
      if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.06), 220);
    },
    goalCheer() {
      const audio = ensure();
      if (!audio) return;
      const length = Math.floor(audio.sampleRate * 1.4);
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) * 0.35;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      source.connect(filter).connect(audio.destination);
      source.start();
      tone(660, 0.35, 'triangle', 0.12, 880);
    },
  };
}
