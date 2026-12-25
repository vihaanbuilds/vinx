export const DRUM_IDS = [
  'kick',
  'snare',
  'hatClosed',
  'hatOpen',
  'clap',
  'rim',
  'tomLow',
  'tomHigh',
  'crash',
  'ride',
  'shaker',
  'cowbell',
] as const
export type DrumId = (typeof DRUM_IDS)[number]

export const SYNTH_VOICES = [
  'saw',
  'square',
  'fmBell',
  'warmPad',
  'pluck',
  'piano',
  'electricPiano',
  'organ',
  'subBass',
  'bass808',
  'acidBass',
  'nylonGuitar',
  'strings',
  'brass',
  'flute',
  'marimba',
  'kalimba',
  'supersaw',
  'choir',
] as const
export type SynthVoice = (typeof SYNTH_VOICES)[number]

export const SCALE_NAMES = [
  'major',
  'minor',
  'dorian',
  'mixolydian',
  'pentatonicMinor',
  'pentatonicMajor',
  'harmonicMinor',
] as const
export type ScaleName = (typeof SCALE_NAMES)[number]

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
export type KeyName = (typeof KEYS)[number]

export const GENRES = ['trap', 'lofi', 'synthwave', 'house', 'cyber', 'ambient'] as const
export type Genre = (typeof GENRES)[number]

export const GENERATE_TARGETS = ['full', 'drums', 'bass', 'chords', 'lead'] as const
export type GenerateTarget = (typeof GENERATE_TARGETS)[number]

export type TrackKind = 'drum' | 'melodic' | 'stem'
export type MelodicRole = 'bass' | 'lead' | 'chords'

export interface MixerState {
  volume: number
  pan: number
  mute: boolean
  solo: boolean
  filter: number
  reverbSend: number
  delaySend: number
}

export interface DrumStep {
  on: boolean
  velocity: number
}

export interface MelodicStep {
  notes: number[]
  velocity: number
}

export interface StemClipMeta {
  id: string
  name: string
  duration: number
  sampleRate: number
  waveform: number[]
  prompt?: string
}

export interface Track {
  id: string
  name: string
  kind: TrackKind
  color: string
  drumId?: DrumId
  role?: MelodicRole
  voice?: SynthVoice
  /** Added by the user. Can be removed, and Auto-Generate leaves it alone. */
  custom?: boolean
  mixer: MixerState
  drumSteps?: DrumStep[]
  melodicSteps?: MelodicStep[]
  stem?: StemClipMeta | null
}

export interface Project {
  version: 1
  name: string
  bpm: number
  swing: number
  key: KeyName
  scale: ScaleName
  steps: 16 | 32
  masterVolume: number
  metronome: boolean
  tracks: Track[]
}

export interface GenerateOptions {
  genre: Genre
  target: GenerateTarget
  energy: number
  keepBpm: boolean
}

export interface HealthStatus {
  status: string
  model: string
  model_loaded: boolean
  device: string
  mock: boolean
  torch_available: boolean
  detail?: string
}

export interface GeneratedClip {
  id: string
  prompt: string
  duration_sec: number
  sample_rate: number
  device: string
  model: string
  bpm?: number | null
  style?: string | null
  audio_url: string
  created_at: string
}
