import type { SynthVoice } from '../types.ts'
import { createNoise } from './graph.ts'

export interface NoteParams {
  ctx: BaseAudioContext
  dest: AudioNode
  freq: number
  time: number
  duration: number
  vel: number
}

type Instrument = (note: NoteParams) => void

/** Instruments built from the helpers below. The original five voices live in synths.ts. */
export const INSTRUMENTS: Partial<Record<SynthVoice, Instrument>> = {
  piano: playPiano,
  electricPiano: playElectricPiano,
  organ: playOrgan,
  subBass: playSubBass,
  bass808: play808,
  acidBass: playAcidBass,
  nylonGuitar: playNylonGuitar,
  strings: playStrings,
  brass: playBrass,
  flute: playFlute,
  marimba: playMarimba,
  kalimba: playKalimba,
  supersaw: playSupersaw,
  choir: playChoir,
}

// ---------------------------------------------------------------- helpers

function addOsc(
  ctx: BaseAudioContext,
  target: AudioNode,
  type: OscillatorType,
  freq: number,
  time: number,
  stop: number,
  detune = 0,
): OscillatorNode {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, time)
  osc.detune.setValueAtTime(detune, time)
  osc.connect(target)
  osc.start(time)
  osc.stop(stop)
  return osc
}

/** Attack, fall to `sustain` over the note, then release. Short steps are held until the attack has finished. */
function heldEnvelope(
  { ctx, dest, time, duration }: NoteParams,
  peak: number,
  attack: number,
  sustain: number,
  release: number,
): { gain: GainNode; stop: number } {
  const end = time + Math.max(duration, attack + 0.04)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + attack)
  gain.gain.exponentialRampToValueAtTime(peak * sustain, end)
  gain.gain.exponentialRampToValueAtTime(0.0001, end + release)
  gain.connect(dest)
  return { gain, stop: end + release + 0.02 }
}

/** One struck sine partial that rings out on its own. */
function addPartial(
  ctx: BaseAudioContext,
  target: AudioNode,
  freq: number,
  time: number,
  peak: number,
  decay: number,
): void {
  if (freq >= ctx.sampleRate / 2) return
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay)
  gain.connect(target)
  addOsc(ctx, gain, 'sine', freq, time, time + decay + 0.02)
}

function addFilter(
  ctx: BaseAudioContext,
  target: AudioNode,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
): BiquadFilterNode {
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.value = Math.min(frequency, ctx.sampleRate * 0.45)
  filter.Q.value = q
  filter.connect(target)
  return filter
}

function addVibrato(
  ctx: BaseAudioContext,
  oscillators: OscillatorNode[],
  rate: number,
  cents: number,
  time: number,
  stop: number,
): void {
  const depth = ctx.createGain()
  depth.gain.setValueAtTime(0, time)
  depth.gain.linearRampToValueAtTime(cents, time + 0.3)
  addOsc(ctx, depth, 'sine', rate, time, stop)
  for (const osc of oscillators) depth.connect(osc.detune)
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

function addNoise(ctx: BaseAudioContext, target: AudioNode, time: number, stop: number): void {
  let buffer = noiseCache.get(ctx)
  if (!buffer) {
    buffer = createNoise(ctx)
    noiseCache.set(ctx, buffer)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.connect(target)
  source.start(time)
  source.stop(stop)
}

// ------------------------------------------------------------------- keys

function playPiano(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, 1, 0.002, 0.9, 0.3)
  const ring = Math.min(2.6, Math.max(0.7, 2.4 * (262 / freq) ** 0.5))
  const levels = [1, 0.5, 0.3, 0.2, 0.11, 0.07, 0.04]
  levels.forEach((level, index) => {
    const n = index + 1
    // Real strings are slightly stiff, so upper partials run sharp.
    const partial = freq * n * Math.sqrt(1 + 0.0004 * n * n)
    const brightness = index === 0 ? 1 : 0.4 + vel * 0.6
    addPartial(ctx, gain, partial, time, vel * 0.2 * level * brightness, ring / (1 + index * 0.45))
  })
  addPartial(ctx, gain, freq * 1.0015, time, vel * 0.08, ring)

  const hammer = ctx.createGain()
  hammer.gain.setValueAtTime(vel * 0.12, time)
  hammer.gain.exponentialRampToValueAtTime(0.0001, time + 0.035)
  hammer.connect(gain)
  addNoise(ctx, addFilter(ctx, hammer, 'bandpass', 1800), time, Math.min(stop, time + 0.05))
}

function playElectricPiano(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.3, 0.004, 0.45, 0.35)
  const carrier = addOsc(ctx, gain, 'sine', freq, time, stop)
  const depth = ctx.createGain()
  depth.gain.setValueAtTime(freq * 1.5 * vel, time)
  depth.gain.exponentialRampToValueAtTime(freq * 0.15, time + 0.5)
  depth.connect(carrier.frequency)
  addOsc(ctx, depth, 'sine', freq, time, stop)
  addPartial(ctx, gain, freq * 14, time, 0.12, 0.18)
}

function playOrgan(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.13, 0.008, 0.95, 0.06)
  const drawbars: [number, number][] = [
    [0.5, 0.7],
    [1, 1],
    [1.5, 0.45],
    [2, 0.6],
    [3, 0.3],
    [4, 0.25],
  ]
  const oscillators = drawbars.map(([ratio, level]) => {
    const bar = ctx.createGain()
    bar.gain.value = level
    bar.connect(gain)
    return addOsc(ctx, bar, 'sine', freq * ratio, time, stop)
  })
  addVibrato(ctx, oscillators, 6.2, 7, time, stop)
}

// ------------------------------------------------------------------- bass

function playSubBass(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.42, 0.008, 0.85, 0.08)
  addOsc(ctx, gain, 'sine', freq, time, stop)
  // A little second harmonic keeps it audible on laptop speakers.
  const harmonic = ctx.createGain()
  harmonic.gain.value = 0.22
  harmonic.connect(gain)
  addOsc(ctx, harmonic, 'triangle', freq * 2, time, stop)
}

const driveCurve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.4))

function play808({ ctx, dest, freq, time, duration, vel }: NoteParams): void {
  const decay = Math.max(0.6, duration * 2.2)
  const output = ctx.createGain()
  output.gain.value = 0.42
  output.connect(dest)
  const drive = ctx.createWaveShaper()
  drive.curve = driveCurve
  drive.connect(output)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(vel, time + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay)
  gain.connect(drive)
  const osc = addOsc(ctx, gain, 'sine', freq * 2.4, time, time + decay + 0.02)
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.06)
}

function playAcidBass(note: NoteParams): void {
  const { ctx, freq, time, duration, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.16, 0.005, 0.7, 0.06)
  const filter = addFilter(ctx, gain, 'lowpass', 800, 13)
  filter.frequency.setValueAtTime(Math.min(5200, freq * (10 + vel * 14)), time)
  filter.frequency.exponentialRampToValueAtTime(freq * 2.2, time + Math.max(0.12, duration * 0.9))
  addOsc(ctx, filter, 'sawtooth', freq, time, stop)
}

// ------------------------------------------------------- guitar and strings

const pluckCache = new Map<string, AudioBuffer>()

/** Karplus-Strong plucked string, rendered once per pitch and reused. */
function pluckBuffer(ctx: BaseAudioContext, freq: number): AudioBuffer {
  const key = `${ctx.sampleRate}:${freq.toFixed(2)}`
  const cached = pluckCache.get(key)
  if (cached) return cached

  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.floor(rate * 1.8), rate)
  const data = buffer.getChannelData(0)
  // The averaging filter below delays by half a sample, so take that off the loop length.
  const period = rate / freq - 0.5
  const whole = Math.floor(period)
  const fraction = period - whole
  const feedback = 0.001 ** (1 / (freq * 2.6))

  let smooth = 0
  for (let i = 0; i <= whole; i += 1) {
    smooth += 0.45 * (Math.random() * 2 - 1 - smooth)
    data[i] = smooth
  }
  let previous = 0
  for (let i = whole + 1; i < data.length; i += 1) {
    const delayed = data[i - whole] * (1 - fraction) + data[i - whole - 1] * fraction
    data[i] = feedback * 0.5 * (delayed + previous)
    previous = delayed
  }

  let peak = 0
  for (const sample of data) peak = Math.max(peak, Math.abs(sample))
  const fade = Math.floor(rate * 0.1)
  for (let i = 0; i < data.length; i += 1) {
    data[i] = (data[i] / (peak || 1)) * Math.min(1, (data.length - i) / fade)
  }
  pluckCache.set(key, buffer)
  return buffer
}

function playNylonGuitar({ ctx, dest, freq, time, vel }: NoteParams): void {
  const gain = ctx.createGain()
  gain.gain.value = vel * 0.42
  gain.connect(dest)
  const body = addFilter(ctx, gain, 'peaking', 220, 1)
  body.gain.value = 4
  const tone = addFilter(ctx, body, 'lowpass', 1800 + vel * 2600)
  const source = ctx.createBufferSource()
  source.buffer = pluckBuffer(ctx, freq)
  source.connect(tone)
  source.start(time)
}

function playStrings(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.1, 0.09, 0.9, 0.35)
  const highpass = addFilter(ctx, gain, 'highpass', 160)
  const lowpass = addFilter(ctx, highpass, 'lowpass', 2800, 0.5)
  const oscillators = [-11, -4, 5, 12].map((detune) => addOsc(ctx, lowpass, 'sawtooth', freq, time, stop, detune))
  addVibrato(ctx, oscillators, 5.3, 9, time, stop)
}

// --------------------------------------------------------- brass and wind

function playBrass(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.17, 0.035, 0.8, 0.12)
  const filter = addFilter(ctx, gain, 'lowpass', freq, 1.2)
  filter.frequency.setValueAtTime(freq * 1.2, time)
  filter.frequency.exponentialRampToValueAtTime(Math.min(9000, freq * (4 + vel * 5)), time + 0.07)
  filter.frequency.exponentialRampToValueAtTime(Math.min(7000, freq * 3.5), time + 0.3)
  const oscillators = [-5, 5].map((detune) => addOsc(ctx, filter, 'sawtooth', freq, time, stop, detune))
  addVibrato(ctx, oscillators, 5, 6, time, stop)
}

function playFlute(note: NoteParams): void {
  const { ctx, freq, time, vel } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.26, 0.045, 0.85, 0.12)
  const overtone = ctx.createGain()
  overtone.gain.value = 0.16
  overtone.connect(gain)
  const oscillators = [
    addOsc(ctx, gain, 'sine', freq, time, stop),
    addOsc(ctx, overtone, 'sine', freq * 2, time, stop),
  ]
  addVibrato(ctx, oscillators, 5.1, 11, time, stop)

  const breath = ctx.createGain()
  breath.gain.setValueAtTime(0.6, time)
  breath.gain.exponentialRampToValueAtTime(0.18, time + 0.09)
  breath.connect(gain)
  addNoise(ctx, addFilter(ctx, breath, 'bandpass', freq * 2, 2.5), time, stop)
}

// ---------------------------------------------------------------- mallets

function playMarimba({ ctx, dest, freq, time, vel }: NoteParams): void {
  const ring = Math.min(1, Math.max(0.35, 0.7 * (262 / freq) ** 0.5))
  addPartial(ctx, dest, freq, time, vel * 0.32, ring)
  addPartial(ctx, dest, freq * 3.93, time, vel * 0.09, ring * 0.3)
  addPartial(ctx, dest, freq * 9.2, time, vel * 0.04, 0.05)
}

function playKalimba({ ctx, dest, freq, time, vel }: NoteParams): void {
  addPartial(ctx, dest, freq, time, vel * 0.28, 1.3)
  addPartial(ctx, dest, freq * 2.01, time, vel * 0.05, 0.6)
  addPartial(ctx, dest, freq * 5.4, time, vel * 0.08, 0.14)
  addPartial(ctx, dest, freq * 8.9, time, vel * 0.04, 0.06)
}

// ------------------------------------------------------------------ synth

function playSupersaw(note: NoteParams): void {
  const { ctx, freq, vel, time } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.075, 0.01, 0.85, 0.18)
  const highpass = addFilter(ctx, gain, 'highpass', freq * 0.8)
  const lowpass = addFilter(ctx, highpass, 'lowpass', 7500)
  const detunes = [-24, -15, -7, 0, 8, 16, 25]
  detunes.forEach((detune, index) => {
    // Spread the start points over one cycle, otherwise the saws stack into a loud click.
    const offset = ((index * 3) % detunes.length) / detunes.length / freq
    addOsc(ctx, lowpass, 'sawtooth', freq, time + offset, stop, detune)
  })
}

function playChoir(note: NoteParams): void {
  const { ctx, freq, vel, time } = note
  const { gain, stop } = heldEnvelope(note, vel * 0.3, 0.1, 0.9, 0.35)
  // Formants of a sung "ah".
  const formants: [number, number, number][] = [
    [700, 1, 5],
    [1120, 0.55, 8],
    [2600, 0.25, 10],
  ]
  const source = ctx.createGain()
  source.gain.value = 0.5
  for (const [frequency, level, q] of formants) {
    const formantGain = ctx.createGain()
    formantGain.gain.value = level
    formantGain.connect(gain)
    source.connect(addFilter(ctx, formantGain, 'bandpass', frequency, q))
  }
  // Some unfiltered fundamental so low notes keep their pitch.
  source.connect(addFilter(ctx, gain, 'lowpass', freq * 1.2))
  const oscillators = [-13, -3, 6, 14].map((detune) => addOsc(ctx, source, 'sawtooth', freq, time, stop, detune))
  addVibrato(ctx, oscillators, 5, 14, time, stop)
}
