// Tiny WebAudio sound kit: boot, whistle, post and a crowd that swells.
// Everything is synthesised in code, so the game loads no audio files.

let context = null;
let muted = false;
let crowdGain = null;

export function setMuted(value) {
  muted = value;
  if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.035;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  startCrowdBed();
  return context;
}

function startCrowdBed() {
  const seconds = 2;
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 2.4;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 620;
  filter.Q.value = 0.45;
  crowdGain = context.createGain();
  crowdGain.gain.value = muted ? 0 : 0.035;
  source.connect(filter).connect(crowdGain).connect(context.destination);
  source.start();
}

function tone(frequency, duration, type = 'sine', volume = 0.12, slideTo = null) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function kickSound(power = 0.5) {
  tone(120 + power * 60, 0.12, 'triangle', 0.10 + power * 0.12, 55);
}

export function passSound() {
  tone(190, 0.08, 'triangle', 0.07, 90);
}

export function tackleSound() {
  tone(85, 0.16, 'square', 0.05, 45);
}

export function postSound() {
  tone(1180, 0.55, 'sine', 0.10, 1150);
  tone(1760, 0.35, 'sine', 0.05, 1700);
}

export function whistleSound(long = false) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const blasts = long ? [0, 0.28, 0.56] : [0];
  for (const offset of blasts) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + offset;
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.045, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (long ? 0.24 : 0.18));
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  }
}

export function goalCheer() {
  const ctx = ensureContext();
  if (!ctx) return;
  if (crowdGain && !muted) {
    const now = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(now);
    crowdGain.gain.setValueAtTime(0.035, now);
    crowdGain.gain.linearRampToValueAtTime(0.22, now + 0.18);
    crowdGain.gain.exponentialRampToValueAtTime(0.04, now + 2.6);
  }
  [523, 659, 784, 1046].forEach((note, index) => {
    setTimeout(() => tone(note, 0.34, 'triangle', 0.09), index * 110);
  });
}

export function uiSound() {
  tone(660, 0.07, 'sine', 0.06, 880);
}
