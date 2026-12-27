// The sound of a small, happy trunk. It is made by the browser, so there is no sound file. It is off
// until the person switches it on.
let player: AudioContext | undefined;

export function toot() {
  player ??= new AudioContext();
  const start = player.currentTime + 0.08;
  // Two notes, the second one higher: too-tee!
  for (const [note, from, long] of [
    [233, 0, 0.13],
    [349, 0.16, 0.34],
  ] as const) {
    const at = start + from;
    const voice = player.createOscillator();
    const throat = player.createBiquadFilter();
    const loudness = player.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(note * 0.86, at);
    voice.frequency.exponentialRampToValueAtTime(note, at + 0.05);
    throat.type = 'lowpass';
    throat.frequency.setValueAtTime(500, at);
    throat.frequency.linearRampToValueAtTime(1900, at + 0.06);
    throat.frequency.linearRampToValueAtTime(700, at + long);
    loudness.gain.setValueAtTime(0, at);
    loudness.gain.linearRampToValueAtTime(0.13, at + 0.03);
    loudness.gain.setValueAtTime(0.13, at + long * 0.6);
    loudness.gain.linearRampToValueAtTime(0, at + long);
    voice.connect(throat).connect(loudness).connect(player.destination);
    voice.start(at);
    voice.stop(at + long);
  }
}
