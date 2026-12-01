// Emberwild — sound: every noise is synthesized live with WebAudio. No audio
// files, no network, nothing to load. Starts on the first key or click.
let ctx = null;
let master = null;
let windNodes = null;

function ensureContext() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

/** Unlock audio on the first user gesture; safe to call any number of times. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
  if (c && !windNodes) startWind(c);
}

/** A soft looping wind bed made from filtered noise. */
function startWind(c) {
  const buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = c.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const gain = c.createGain();
  gain.gain.value = 0.05;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  windNodes = { gain, filter };
}

/** One short oscillator blip with a pitch slide and a decay. */
function blip(type, fromHz, toHz, seconds, volume, when) {
  const c = ensureContext();
  if (!c || !master) return;
  const t0 = c.currentTime + (when || 0);
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(fromHz, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), t0 + seconds);
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

/** A short burst of filtered noise (chop, thud, splash). */
function noiseBurst(seconds, filterHz, volume, when) {
  const c = ensureContext();
  if (!c || !master) return;
  const t0 = c.currentTime + (when || 0);
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterHz;
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

/** Play the named game event. Unknown names are ignored. */
export function playSound(name) {
  switch (name) {
    case 'gather':
      blip('triangle', 620, 940, 0.09, 0.22);
      noiseBurst(0.06, 2400, 0.12);
      break;
    case 'chop':
      noiseBurst(0.09, 1200, 0.3);
      blip('sine', 180, 90, 0.08, 0.18);
      break;
    case 'swing':
      noiseBurst(0.12, 3000, 0.14);
      break;
    case 'hit':
      blip('square', 220, 70, 0.12, 0.25);
      noiseBurst(0.08, 900, 0.2);
      break;
    case 'hurt':
      blip('sawtooth', 160, 60, 0.25, 0.3);
      break;
    case 'howl':
      blip('sine', 520, 780, 0.7, 0.12);
      blip('sine', 780, 420, 0.9, 0.1, 0.55);
      break;
    case 'growl':
      // Bear: a low, long rumble — sawtooth sliding down + low noise.
      blip('sawtooth', 95, 48, 0.8, 0.3);
      noiseBurst(0.7, 320, 0.2);
      blip('sawtooth', 70, 45, 0.6, 0.2, 0.15);
      break;
    case 'squeal':
      // Boar: a sharp, fast squeal.
      blip('square', 950, 320, 0.22, 0.2);
      blip('square', 1200, 500, 0.18, 0.16, 0.12);
      break;
    case 'warn':
      // Danger sting: two short high blips when a boar telegraphs a charge.
      blip('square', 660, 660, 0.09, 0.2);
      blip('square', 660, 660, 0.09, 0.2, 0.13);
      break;
    case 'charge':
      noiseBurst(0.4, 500, 0.25);
      blip('sawtooth', 130, 60, 0.4, 0.2);
      break;
    case 'shoot':
      noiseBurst(0.08, 2600, 0.18);
      blip('sine', 820, 300, 0.1, 0.14);
      break;
    case 'arrowHit':
      blip('square', 320, 90, 0.1, 0.22);
      noiseBurst(0.06, 1400, 0.16);
      break;
    case 'eat':
      blip('triangle', 500, 700, 0.07, 0.2);
      blip('triangle', 700, 900, 0.07, 0.18, 0.09);
      break;
    case 'craft':
      blip('triangle', 440, 660, 0.1, 0.2);
      blip('triangle', 660, 880, 0.12, 0.2, 0.1);
      noiseBurst(0.1, 1800, 0.15, 0.05);
      break;
    case 'fire':
      noiseBurst(0.5, 700, 0.12);
      blip('sine', 120, 60, 0.3, 0.12);
      break;
    case 'die':
      blip('sawtooth', 220, 40, 1.1, 0.3);
      break;
    case 'dawn':
      blip('sine', 392, 392, 0.18, 0.15);
      blip('sine', 523, 523, 0.18, 0.15, 0.16);
      blip('sine', 659, 659, 0.3, 0.15, 0.32);
      break;
    case 'error':
      blip('square', 140, 110, 0.12, 0.16);
      break;
    default:
      break;
  }
}

/** Raise or lower the wind bed with the weather (rain = louder, higher). */
export function setWeatherSound(raining) {
  if (!windNodes) return;
  windNodes.gain.gain.value = raining ? 0.11 : 0.05;
  windNodes.filter.frequency.value = raining ? 900 : 320;
}
