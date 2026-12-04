// audio.js — all sound is synthesized with WebAudio, no audio files.
// One job: turn game events into short bleeps, pings and hums.

let ctx = null;
let muted = false;
let thrustNode = null;

function ensureContext() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Unlock audio on the first user gesture (browsers require it).
export function unlockAudio() {
  ensureContext();
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopThrustHum();
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(freq, duration, type, volume, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
  gain.gain.setValueAtTime(volume || 0.12, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration);
}

export function playClick() {
  blip(660, 0.06, 'square', 0.05);
}

export function playScanPing() {
  blip(880, 0.5, 'sine', 0.1, 220);
}

export function playDiscovery() {
  // A little rising arpeggio — the "something found" moment.
  blip(523, 0.18, 'triangle', 0.12);
  setTimeout(() => blip(659, 0.18, 'triangle', 0.12), 110);
  setTimeout(() => blip(784, 0.3, 'triangle', 0.14), 220);
}

export function playHarvestTick() {
  blip(440, 0.08, 'square', 0.05, 520);
}

export function playHarvestDone() {
  blip(392, 0.12, 'triangle', 0.1);
  setTimeout(() => blip(523, 0.2, 'triangle', 0.12), 100);
}

export function playThud() {
  blip(120, 0.25, 'sawtooth', 0.16, 60);
}

export function playAlarm() {
  blip(220, 0.3, 'square', 0.1, 180);
  setTimeout(() => blip(220, 0.3, 'square', 0.1, 180), 350);
}

export function playWin() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => setTimeout(() => blip(n, 0.35, 'triangle', 0.12), i * 160));
}

export function playLose() {
  blip(330, 0.6, 'sawtooth', 0.1, 110);
}

// A soft filtered-noise hum while the main engine burns.
export function startThrustHum() {
  if (muted) return;
  const ac = ensureContext();
  if (!ac || thrustNode) return;
  const buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const gain = ac.createGain();
  gain.gain.value = 0.05;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
  thrustNode = { src, gain };
}

export function stopThrustHum() {
  if (!thrustNode) return;
  try {
    thrustNode.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    thrustNode.src.stop(ctx.currentTime + 0.1);
  } catch (e) { /* already stopped */ }
  thrustNode = null;
}
