import type { MixerState, Project, Track } from '../types.ts'

export interface TrackNodes {
  input: GainNode
  filter: BiquadFilterNode
  panner: StereoPannerNode
  dry: GainNode
  reverbSend: GainNode
  delaySend: GainNode
}

export interface StudioGraph {
  master: GainNode
  reverb: ConvolverNode
  reverbReturn: GainNode
  delay: DelayNode
  delayFeedback: GainNode
  delayReturn: GainNode
  tracks: Map<string, TrackNodes>
  noise: AudioBuffer
}

export function createImpulse(ctx: BaseAudioContext, seconds = 1.8): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.4
    }
  }
  return impulse
}

export function createNoise(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 1)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
  return buffer
}

export function filterFrequency(amount: number): number {
  const t = Math.max(0, Math.min(1, amount))
  return 180 * (18000 / 180) ** t
}

export function trackAudible(track: Track, tracks: Track[]): boolean {
  const anySolo = tracks.some((item) => item.mixer.solo)
  if (anySolo) return track.mixer.solo && !track.mixer.mute
  return !track.mixer.mute
}

export function createStudioGraph(ctx: BaseAudioContext, project: Project): StudioGraph {
  const master = ctx.createGain()
  master.gain.value = project.masterVolume
  master.connect(ctx.destination)

  const reverb = ctx.createConvolver()
  reverb.buffer = createImpulse(ctx)
  const reverbReturn = ctx.createGain()
  reverbReturn.gain.value = 0.9
  reverb.connect(reverbReturn)
  reverbReturn.connect(master)

  const delay = ctx.createDelay(1.5)
  delay.delayTime.value = 60 / project.bpm / 2
  const delayFeedback = ctx.createGain()
  delayFeedback.gain.value = 0.32
  const delayFilter = ctx.createBiquadFilter()
  delayFilter.type = 'lowpass'
  delayFilter.frequency.value = 2400
  const delayReturn = ctx.createGain()
  delayReturn.gain.value = 0.7
  delay.connect(delayFilter)
  delayFilter.connect(delayFeedback)
  delayFeedback.connect(delay)
  delayFilter.connect(delayReturn)
  delayReturn.connect(master)

  const tracks = new Map<string, TrackNodes>()
  for (const track of project.tracks) {
    tracks.set(track.id, createTrackNodes(ctx, master, reverb, delay, track, project.tracks))
  }

  return {
    master,
    reverb,
    reverbReturn,
    delay,
    delayFeedback,
    delayReturn,
    tracks,
    noise: createNoise(ctx),
  }
}

export function createTrackNodes(
  ctx: BaseAudioContext,
  master: GainNode,
  reverb: ConvolverNode,
  delay: DelayNode,
  track: Track,
  allTracks: Track[],
): TrackNodes {
  const input = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = filterFrequency(track.mixer.filter)
  filter.Q.value = 0.7
  const panner = ctx.createStereoPanner()
  panner.pan.value = track.mixer.pan
  const dry = ctx.createGain()
  const reverbSend = ctx.createGain()
  const delaySend = ctx.createGain()

  input.connect(filter)
  filter.connect(panner)
  panner.connect(dry)
  dry.connect(master)
  panner.connect(reverbSend)
  reverbSend.connect(reverb)
  panner.connect(delaySend)
  delaySend.connect(delay)

  applyMixer(input, filter, panner, dry, reverbSend, delaySend, track, allTracks)

  return { input, filter, panner, dry, reverbSend, delaySend }
}

export function applyMixer(
  _input: GainNode,
  filter: BiquadFilterNode,
  panner: StereoPannerNode,
  dry: GainNode,
  reverbSend: GainNode,
  delaySend: GainNode,
  track: Track,
  allTracks: Track[],
): void {
  const audible = trackAudible(track, allTracks)
  dry.gain.value = audible ? track.mixer.volume : 0
  reverbSend.gain.value = audible ? track.mixer.reverbSend * track.mixer.volume : 0
  delaySend.gain.value = audible ? track.mixer.delaySend * track.mixer.volume : 0
  panner.pan.value = track.mixer.pan
  filter.frequency.value = filterFrequency(track.mixer.filter)
}

export function applyProjectMix(graph: StudioGraph, project: Project): void {
  graph.master.gain.value = project.masterVolume
  graph.delay.delayTime.value = 60 / project.bpm / 2
  for (const track of project.tracks) {
    const nodes = graph.tracks.get(track.id)
    if (!nodes) continue
    applyMixer(nodes.input, nodes.filter, nodes.panner, nodes.dry, nodes.reverbSend, nodes.delaySend, track, project.tracks)
  }
}

export function mixerEquals(a: MixerState, b: MixerState): boolean {
  return (
    a.volume === b.volume &&
    a.pan === b.pan &&
    a.mute === b.mute &&
    a.solo === b.solo &&
    a.filter === b.filter &&
    a.reverbSend === b.reverbSend &&
    a.delaySend === b.delaySend
  )
}
