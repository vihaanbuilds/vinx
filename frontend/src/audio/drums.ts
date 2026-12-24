import type { DrumId } from '../types.ts'

export function playDrum(
  ctx: BaseAudioContext,
  dest: AudioNode,
  drumId: DrumId,
  time: number,
  velocity: number,
  noise: AudioBuffer,
): void {
  const vel = Math.max(0.05, Math.min(1, velocity))
  switch (drumId) {
    case 'kick':
      playKick(ctx, dest, time, vel)
      break
    case 'snare':
      playSnare(ctx, dest, time, vel, noise)
      break
    case 'hatClosed':
      playHat(ctx, dest, time, vel, noise, 0.045, 7800)
      break
    case 'hatOpen':
      playHat(ctx, dest, time, vel, noise, 0.28, 7000)
      break
    case 'clap':
      playClap(ctx, dest, time, vel, noise)
      break
    case 'rim':
      playRim(ctx, dest, time, vel, noise)
      break
  }
}

function playKick(ctx: BaseAudioContext, dest: AudioNode, time: number, vel: number): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(148, time)
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.11)
  gain.gain.setValueAtTime(vel * 1.15, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.38)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + 0.4)

  const click = ctx.createOscillator()
  const clickGain = ctx.createGain()
  click.type = 'triangle'
  click.frequency.setValueAtTime(1800, time)
  clickGain.gain.setValueAtTime(vel * 0.18, time)
  clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.02)
  click.connect(clickGain)
  clickGain.connect(dest)
  click.start(time)
  click.stop(time + 0.03)
}

function playSnare(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  vel: number,
  noise: AudioBuffer,
): void {
  const osc = ctx.createOscillator()
  const oscGain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(196, time)
  osc.frequency.exponentialRampToValueAtTime(140, time + 0.08)
  oscGain.gain.setValueAtTime(vel * 0.55, time)
  oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12)
  osc.connect(oscGain)
  oscGain.connect(dest)
  osc.start(time)
  osc.stop(time + 0.14)

  noiseBurst(ctx, dest, noise, time, vel * 0.7, 0.16, 'bandpass', 1800, 0.8)
}

function playHat(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  vel: number,
  noise: AudioBuffer,
  duration: number,
  cutoff: number,
): void {
  noiseBurst(ctx, dest, noise, time, vel * 0.38, duration, 'highpass', cutoff, 0.7)
}

function playClap(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  vel: number,
  noise: AudioBuffer,
): void {
  const offsets = [0, 0.012, 0.023]
  offsets.forEach((offset, index) => {
    noiseBurst(ctx, dest, noise, time + offset, vel * (index === 2 ? 0.7 : 0.4), 0.08, 'bandpass', 1200, 0.9)
  })
  noiseBurst(ctx, dest, noise, time + 0.03, vel * 0.45, 0.18, 'bandpass', 1000, 0.7)
}

function playRim(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  vel: number,
  noise: AudioBuffer,
): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(820, time)
  osc.frequency.exponentialRampToValueAtTime(420, time + 0.03)
  gain.gain.setValueAtTime(vel * 0.28, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + 0.06)
  noiseBurst(ctx, dest, noise, time, vel * 0.22, 0.04, 'bandpass', 2400, 1.4)
}

function noiseBurst(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noise: AudioBuffer,
  time: number,
  vel: number,
  duration: number,
  type: BiquadFilterType,
  frequency: number,
  q: number,
): void {
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(frequency, time)
  filter.Q.value = q
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(vel, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start(time)
  src.stop(time + duration + 0.02)
}

export function playMetronome(ctx: BaseAudioContext, dest: AudioNode, time: number, accent: boolean): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(accent ? 1480 : 980, time)
  gain.gain.setValueAtTime(accent ? 0.12 : 0.07, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + 0.05)
}
