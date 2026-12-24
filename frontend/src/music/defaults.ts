import type { DrumId, DrumStep, MelodicStep, MixerState, Project, Track } from '../types.ts'

export const TRACK_COLORS = {
  kick: '#ff3b5c',
  snare: '#ff8a3d',
  hatClosed: '#f5d76e',
  hatOpen: '#c6f54a',
  clap: '#3dffe0',
  rim: '#4dc3ff',
  bass: '#7a5cff',
  lead: '#ff4dce',
  chords: '#5ce1ff',
  stem: '#f0c36a',
} as const

export function emptyDrumSteps(steps: number): DrumStep[] {
  return Array.from({ length: steps }, () => ({ on: false, velocity: 0.9 }))
}

export function emptyMelodicSteps(steps: number): MelodicStep[] {
  return Array.from({ length: steps }, () => ({ notes: [], velocity: 0.85 }))
}

export function defaultMixer(overrides: Partial<MixerState> = {}): MixerState {
  return {
    volume: 0.82,
    pan: 0,
    mute: false,
    solo: false,
    filter: 1,
    reverbSend: 0.08,
    delaySend: 0.04,
    ...overrides,
  }
}

function drumTrack(id: DrumId, name: string, steps: number, mixer?: Partial<MixerState>): Track {
  return {
    id,
    name,
    kind: 'drum',
    color: TRACK_COLORS[id],
    drumId: id,
    mixer: defaultMixer(mixer),
    drumSteps: emptyDrumSteps(steps),
  }
}

export function createStemTrack(index: number): Track {
  return {
    id: `stem-${index}`,
    name: `Stem ${index}`,
    kind: 'stem',
    color: TRACK_COLORS.stem,
    mixer: defaultMixer({ volume: 0.78, reverbSend: 0.12, delaySend: 0.06 }),
    stem: null,
  }
}

export function resizeTrackSteps(track: Track, steps: number): Track {
  if (track.kind === 'drum') {
    const current = track.drumSteps ?? emptyDrumSteps(steps)
    const next = emptyDrumSteps(steps)
    for (let i = 0; i < steps; i += 1) next[i] = current[i % current.length] ?? next[i]
    return { ...track, drumSteps: next }
  }
  if (track.kind === 'melodic') {
    const current = track.melodicSteps ?? emptyMelodicSteps(steps)
    const next = emptyMelodicSteps(steps)
    for (let i = 0; i < steps; i += 1) {
      const src = current[i % current.length]
      next[i] = src ? { notes: [...src.notes], velocity: src.velocity } : next[i]
    }
    return { ...track, melodicSteps: next }
  }
  return track
}

export function createDefaultProject(): Project {
  const steps = 16
  return {
    version: 1,
    name: 'Untitled Session',
    bpm: 118,
    swing: 0.08,
    key: 'A',
    scale: 'minor',
    steps,
    masterVolume: 0.85,
    metronome: false,
    tracks: [
      drumTrack('kick', 'Kick', steps, { volume: 0.95, reverbSend: 0.02, delaySend: 0 }),
      drumTrack('snare', 'Snare', steps, { volume: 0.86, reverbSend: 0.1 }),
      drumTrack('hatClosed', 'Hat Closed', steps, { volume: 0.62, pan: 0.12, reverbSend: 0.04 }),
      drumTrack('hatOpen', 'Hat Open', steps, { volume: 0.58, pan: 0.18, reverbSend: 0.08 }),
      drumTrack('clap', 'Clap', steps, { volume: 0.74, reverbSend: 0.14 }),
      drumTrack('rim', 'Rim / Perc', steps, { volume: 0.6, pan: -0.16, delaySend: 0.1 }),
      {
        id: 'bass',
        name: 'Sub / Bass',
        kind: 'melodic',
        color: TRACK_COLORS.bass,
        role: 'bass',
        voice: 'saw',
        mixer: defaultMixer({ volume: 0.88, filter: 0.62, reverbSend: 0.02, delaySend: 0 }),
        melodicSteps: emptyMelodicSteps(steps),
      },
      {
        id: 'lead',
        name: 'Lead Synth',
        kind: 'melodic',
        color: TRACK_COLORS.lead,
        role: 'lead',
        voice: 'pluck',
        mixer: defaultMixer({ volume: 0.72, delaySend: 0.18, reverbSend: 0.16 }),
        melodicSteps: emptyMelodicSteps(steps),
      },
      {
        id: 'chords',
        name: 'Chords / Pad',
        kind: 'melodic',
        color: TRACK_COLORS.chords,
        role: 'chords',
        voice: 'warmPad',
        mixer: defaultMixer({ volume: 0.64, filter: 0.7, reverbSend: 0.28, delaySend: 0.08 }),
        melodicSteps: emptyMelodicSteps(steps),
      },
      createStemTrack(1),
      createStemTrack(2),
    ],
  }
}

export const GENRE_LABELS = {
  trap: 'Trap',
  lofi: 'Lo-Fi',
  synthwave: 'Synthwave',
  house: 'House',
  cyber: 'Cyber / EDM',
  ambient: 'Ambient',
} as const

export const VOICE_LABELS = {
  saw: 'Saw',
  square: 'Square',
  fmBell: 'FM Bell',
  warmPad: 'Warm Pad',
  pluck: 'Pluck',
} as const
