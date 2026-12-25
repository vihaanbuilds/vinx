import { playDrum, playMetronome } from './drums.ts'
import { applyProjectMix, createStudioGraph, createTrackNodes, type StudioGraph } from './graph.ts'
import { playSynthNote } from './synths.ts'
import { encodeWav } from './wav.ts'
import type { DrumId, Project, Track } from '../types.ts'

const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD = 0.12

export class StudioEngine {
  private ctx: AudioContext | null = null
  private graph: StudioGraph | null = null
  private project: Project
  private playing = false
  private recording = false
  private timer: number | null = null
  private nextStepTime = 0
  private currentStep = 0
  private startTime = 0
  private stemSources: AudioBufferSourceNode[] = []
  private stemBuffers = new Map<string, AudioBuffer>()
  private listeners = new Set<() => void>()

  constructor(project: Project) {
    this.project = project
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  isPlaying(): boolean {
    return this.playing
  }

  isRecording(): boolean {
    return this.recording
  }

  getCurrentStep(): number {
    if (!this.playing || !this.ctx) return 0
    const stepDur = this.stepDuration()
    const elapsed = Math.max(0, this.ctx.currentTime - this.startTime)
    return Math.floor(elapsed / stepDur) % this.project.steps
  }

  getContext(): AudioContext | null {
    return this.ctx
  }

  getStemBuffer(id: string): AudioBuffer | undefined {
    return this.stemBuffers.get(id)
  }

  setStemBuffer(id: string, buffer: AudioBuffer): void {
    this.stemBuffers.set(id, buffer)
    if (this.playing) this.restartStems()
  }

  clearStemBuffer(id: string): void {
    this.stemBuffers.delete(id)
    if (this.playing) this.restartStems()
  }

  setProject(project: Project): void {
    const bpmChanged = project.bpm !== this.project.bpm || project.steps !== this.project.steps
    this.project = project
    if (this.ctx && this.graph) {
      this.ensureTrackNodes()
      applyProjectMix(this.graph, project)
    }
    if (this.playing && bpmChanged) this.restartStems()
  }

  setRecording(recording: boolean): void {
    this.recording = recording
    this.emit()
  }

  async ensure(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.graph = createStudioGraph(this.ctx, this.project)
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    return this.ctx
  }

  async play(): Promise<void> {
    const ctx = await this.ensure()
    if (this.playing) return
    this.playing = true
    this.currentStep = 0
    this.nextStepTime = ctx.currentTime + 0.06
    this.startTime = this.nextStepTime
    this.scheduler()
    this.restartStems()
    this.emit()
  }

  stop(): void {
    this.playing = false
    if (this.timer !== null) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
    this.stopStems()
    this.currentStep = 0
    this.emit()
  }

  async toggle(): Promise<void> {
    if (this.playing) this.stop()
    else await this.play()
  }

  async playLiveDrum(drumId: DrumId, velocity = 0.95): Promise<void> {
    const ctx = await this.ensure()
    const track = this.project.tracks.find((item) => item.drumId === drumId)
    const nodes = track && this.graph?.tracks.get(track.id)
    if (!nodes || !this.graph) return
    playDrum(ctx, nodes.input, drumId, ctx.currentTime, velocity, this.graph.noise)
  }

  async playLiveNote(trackId: string, midi: number, velocity = 0.9): Promise<void> {
    const ctx = await this.ensure()
    const track = this.project.tracks.find((item) => item.id === trackId)
    const nodes = this.graph?.tracks.get(trackId)
    if (!track || !nodes) return
    const voice = track.voice ?? 'saw'
    playSynthNote(ctx, nodes.input, voice, midi, ctx.currentTime, 0.35, velocity)
  }

  async decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = await this.ensure()
    return ctx.decodeAudioData(data.slice(0))
  }

  async exportWav(loops = 4): Promise<Blob> {
    const sampleRate = this.ctx?.sampleRate ?? 44100
    const stepDur = 60 / this.project.bpm / 4
    const loopDur = stepDur * this.project.steps
    const duration = loopDur * loops + 1.2
    const offline = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate)
    const graph = createStudioGraph(offline, this.project)
    const start = 0.02

    for (let loop = 0; loop < loops; loop += 1) {
      for (let step = 0; step < this.project.steps; step += 1) {
        const time = start + loop * loopDur + this.stepTimeOffset(step, stepDur)
        this.scheduleStep(offline, graph, step, time, stepDur)
      }
    }

    for (const track of this.project.tracks) {
      if (track.kind !== 'stem' || !track.stem) continue
      const buffer = this.stemBuffers.get(track.stem.id)
      const nodes = graph.tracks.get(track.id)
      if (!buffer || !nodes) continue
      const source = offline.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = stemPlaybackRate(buffer.duration, loopDur)
      source.connect(nodes.input)
      source.start(start)
      source.stop(start + loopDur * loops)
    }

    const rendered = await offline.startRendering()
    return encodeWav(rendered)
  }

  private scheduler = (): void => {
    if (!this.playing || !this.ctx || !this.graph) return
    while (this.nextStepTime < this.ctx.currentTime + SCHEDULE_AHEAD) {
      this.scheduleStep(this.ctx, this.graph, this.currentStep, this.nextStepTime, this.stepDuration())
      this.advance()
    }
    this.timer = window.setTimeout(this.scheduler, LOOKAHEAD_MS)
  }

  private advance(): void {
    const stepDur = this.stepDuration()
    this.nextStepTime += stepDur
    this.currentStep = (this.currentStep + 1) % this.project.steps
  }

  private stepDuration(): number {
    return 60 / this.project.bpm / 4
  }

  private stepTimeOffset(step: number, stepDur: number): number {
    const swing = step % 2 === 1 ? this.project.swing * stepDur * 0.5 : 0
    return step * stepDur + swing
  }

  private scheduleStep(
    ctx: BaseAudioContext,
    graph: StudioGraph,
    step: number,
    time: number,
    stepDur: number,
  ): void {
    if (this.project.metronome && step % 4 === 0) {
      playMetronome(ctx, graph.master, time, step === 0)
    }

    for (const track of this.project.tracks) {
      const nodes = graph.tracks.get(track.id)
      if (!nodes) continue
      if (track.kind === 'drum' && track.drumId && track.drumSteps?.[step]?.on) {
        playDrum(ctx, nodes.input, track.drumId, time, track.drumSteps[step].velocity, graph.noise)
      }
      if (track.kind === 'melodic' && track.melodicSteps?.[step]?.notes.length) {
        const event = track.melodicSteps[step]
        const duration = track.role === 'chords' ? stepDur * 3.4 : track.role === 'bass' ? stepDur * 1.6 : stepDur * 0.95
        for (const midi of event.notes) {
          playSynthNote(ctx, nodes.input, track.voice ?? 'saw', midi, time, duration, event.velocity)
        }
      }
    }
  }

  private ensureTrackNodes(): void {
    if (!this.ctx || !this.graph) return
    const ids = new Set(this.project.tracks.map((track) => track.id))
    for (const [id, nodes] of this.graph.tracks) {
      if (ids.has(id)) continue
      for (const node of Object.values(nodes)) node.disconnect()
      this.graph.tracks.delete(id)
    }
    for (const track of this.project.tracks) {
      if (this.graph.tracks.has(track.id)) continue
      this.graph.tracks.set(
        track.id,
        createTrackNodes(this.ctx, this.graph.master, this.graph.reverb, this.graph.delay, track, this.project.tracks),
      )
    }
  }

  private restartStems(): void {
    this.stopStems()
    if (!this.playing || !this.ctx || !this.graph) return
    const loopDur = this.stepDuration() * this.project.steps
    const when = Math.max(this.ctx.currentTime, this.startTime)
    for (const track of this.project.tracks) {
      if (track.kind !== 'stem' || !track.stem) continue
      const buffer = this.stemBuffers.get(track.stem.id)
      const nodes = this.graph.tracks.get(track.id)
      if (!buffer || !nodes) continue
      const source = this.ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = stemPlaybackRate(buffer.duration, loopDur)
      source.connect(nodes.input)
      source.start(when)
      this.stemSources.push(source)
    }
  }

  private stopStems(): void {
    for (const source of this.stemSources) {
      try {
        source.stop()
      } catch {
        // already stopped
      }
      source.disconnect()
    }
    this.stemSources = []
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }
}

export function stemPlaybackRate(clipDuration: number, loopDuration: number): number {
  if (clipDuration <= 0 || loopDuration <= 0) return 1
  const bars = Math.max(1, Math.round(clipDuration / loopDuration))
  const target = bars * loopDuration
  const ratio = clipDuration / target
  if (ratio > 0.86 && ratio < 1.16) return clipDuration / target
  return 1
}

export function findTrack(project: Project, id: string): Track | undefined {
  return project.tracks.find((track) => track.id === id)
}
