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
    case 'tomLow':
      playTom(ctx, dest, time, vel, 92, 0.42)
      break
    case 'tomHigh':
      playTom(ctx, dest, time, vel, 165, 0.3)
      break
    case 'crash':
      playMetal(ctx, dest, time, vel * 0.09, 420, 5200, 1.5)
      noiseBurst(ctx, dest, noise, time, vel * 0.4, 1.4, 'highpass', 4200, 0.6)
      break
    case 'ride':
      playMetal(ctx, dest, time, vel * 0.16, 510, 7200, 0.7)
      noiseBurst(ctx, dest, noise, time, vel * 0.16, 0.05, 'highpass', 6000, 0.7)
      break
    case 'shaker':
      playShaker(ctx, dest, time, vel, noise)
      break
    case 'cowbell':
      playCowbell(ctx, dest, time, vel)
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

function playTom(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  vel: number,
  freq: number,
  decay: number,
): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq * 1.7, time)
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.08)
  gain.gain.setValueAtTime(vel * 0.8, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(time)
  osc.stop(time + decay + 0.02)
}

/** Clashing square waves with the lows removed: the body of a cymbal. */
function playMetal(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  level: number,
  base: number,
  cutoff: number,
  decay: number,
): void {
  const filter = ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = cutoff
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(level, time)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay)
  filter.connect(gain)
  gain.connect(dest)
  for (const ratio of [1, 1.342, 1.503, 1.853, 2.546, 2.71]) {
    const osc = ctx.createOscillator()
    osc.type = 'square'
    osc.frequency.setValueAtTime(base * ratio, time)
    osc.connect(filter)
    osc.start(time)
    osc.stop(time + decay + 0.02)
  }
}

function playShaker(ctx: BaseAudioContext, dest: AudioNode, time: number, vel: number, noise: AudioBuffer): void {
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 6200
  filter.Q.value = 1.1
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.001, time)
  gain.gain.exponentialRampToValueAtTime(vel * 0.6, time + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start(time)
  src.stop(time + 0.13)
}

function playCowbell(ctx: BaseAudioContext, dest: AudioNode, time: number, vel: number): void {
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 900
  filter.Q.value = 1.2
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(vel * 0.36, time)
  gain.gain.exponentialRampToValueAtTime(vel * 0.11, time + 0.05)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.32)
  filter.connect(gain)
  gain.connect(dest)
  for (const freq of [540, 800]) {
    const osc = ctx.createOscillator()
    osc.type = 'square'
    osc.frequency.setValueAtTime(freq, time)
    osc.connect(filter)
    osc.start(time)
    osc.stop(time + 0.34)
  }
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
  src.loop = duration > 0.9 // the noise buffer is one second long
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
