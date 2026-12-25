import { midiToFreq } from '../music/scales.ts'
import type { SynthVoice } from '../types.ts'
import { INSTRUMENTS } from './instruments.ts'

export function playSynthNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  voice: SynthVoice,
  midi: number,
  time: number,
  duration: number,
  velocity: number,
): void {
  const vel = Math.max(0.05, Math.min(1, velocity))
  const freq = midiToFreq(midi)
  switch (voice) {
    case 'saw':
      playFilteredOsc(ctx, dest, 'sawtooth', freq, time, duration, vel, 0.01, 0.18, 1400, 420)
      break
    case 'square':
      playFilteredOsc(ctx, dest, 'square', freq, time, duration, vel * 0.72, 0.008, 0.14, 1800, 520)
      break
    case 'fmBell':
      playFmBell(ctx, dest, freq, time, duration, vel)
      break
    case 'warmPad':
      playPad(ctx, dest, freq, time, duration, vel)
      break
    case 'pluck':
      playFilteredOsc(ctx, dest, 'sawtooth', freq, time, Math.min(duration, 0.28), vel, 0.004, 0.12, 2400, 280)
      break
    default:
      INSTRUMENTS[voice]?.({ ctx, dest, freq, time, duration, vel })
  }
}

function playFilteredOsc(
  ctx: BaseAudioContext,
  dest: AudioNode,
  type: OscillatorType,
  freq: number,
  time: number,
  duration: number,
  vel: number,
  attack: number,
  release: number,
  filterStart: number,
  filterEnd: number,
): void {
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, time)
  filter.type = 'lowpass'
  filter.Q.value = 0.8
  filter.frequency.setValueAtTime(filterStart, time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterEnd), time + Math.max(0.04, duration * 0.6))
  const end = time + duration
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(vel * 0.28, time + attack)
  gain.gain.setValueAtTime(vel * 0.22, Math.max(time + attack, end - release))
  gain.gain.exponentialRampToValueAtTime(0.0001, end + release)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(end + release + 0.02)
}

function playFmBell(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freq: number,
  time: number,
  duration: number,
  vel: number,
): void {
  const carrier = ctx.createOscillator()
  const modulator = ctx.createOscillator()
  const modGain = ctx.createGain()
  const gain = ctx.createGain()
  carrier.type = 'sine'
  modulator.type = 'sine'
  carrier.frequency.setValueAtTime(freq, time)
  modulator.frequency.setValueAtTime(freq * 2.01, time)
  const end = time + Math.max(duration, 0.35)
  modGain.gain.setValueAtTime(freq * 2.4 * vel, time)
  modGain.gain.exponentialRampToValueAtTime(freq * 0.2, end)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(vel * 0.32, time + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  modulator.connect(modGain)
  modGain.connect(carrier.frequency)
  carrier.connect(gain)
  gain.connect(dest)
  carrier.start(time)
  modulator.start(time)
  carrier.stop(end + 0.02)
  modulator.stop(end + 0.02)
}

function playPad(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freq: number,
  time: number,
  duration: number,
  vel: number,
): void {
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(900, time)
  filter.Q.value = 0.4
  const end = time + duration
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(vel * 0.12, time + 0.12)
  gain.gain.setValueAtTime(vel * 0.1, Math.max(time + 0.12, end - 0.18))
  gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.22)
  filter.connect(gain)
  gain.connect(dest)

  const detunes = [-8, 0, 9]
  for (const detune of detunes) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(freq, time)
    osc.detune.setValueAtTime(detune, time)
    osc.connect(filter)
    osc.start(time)
    osc.stop(end + 0.25)
  }
}
