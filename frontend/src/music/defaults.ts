import type { DrumId, DrumStep, MelodicRole, MelodicStep, MixerState, Project, SynthVoice, Track } from '../types.ts'

export const TRACK_COLORS = {
  kick: '#ff3b5c',
  snare: '#ff8a3d',
  hatClosed: '#f5d76e',
  hatOpen: '#c6f54a',
  clap: '#3dffe0',
  rim: '#4dc3ff',
  tomLow: '#c2410c',
  tomHigh: '#fb923c',
  crash: '#fde68a',
  ride: '#d9f99d',
  shaker: '#86efac',
  cowbell: '#93c5fd',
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

function createDrumTracks(steps: number): Track[] {
  return [
    drumTrack('kick', 'Kick', steps, { volume: 0.95, reverbSend: 0.02, delaySend: 0 }),
    drumTrack('snare', 'Snare', steps, { volume: 0.86, reverbSend: 0.1 }),
    drumTrack('hatClosed', 'Hat Closed', steps, { volume: 0.62, pan: 0.12, reverbSend: 0.04 }),
    drumTrack('hatOpen', 'Hat Open', steps, { volume: 0.58, pan: 0.18, reverbSend: 0.08 }),
    drumTrack('clap', 'Clap', steps, { volume: 0.74, reverbSend: 0.14 }),
    drumTrack('rim', 'Rim / Perc', steps, { volume: 0.6, pan: -0.16, delaySend: 0.1 }),
    drumTrack('tomLow', 'Low Tom', steps, { volume: 0.8, pan: 0.22, reverbSend: 0.1 }),
    drumTrack('tomHigh', 'High Tom', steps, { volume: 0.76, pan: -0.12, reverbSend: 0.1 }),
    drumTrack('crash', 'Crash', steps, { volume: 0.6, pan: -0.24, reverbSend: 0.16 }),
    drumTrack('ride', 'Ride', steps, { volume: 0.56, pan: 0.26, reverbSend: 0.08 }),
    drumTrack('shaker', 'Shaker', steps, { volume: 0.6, pan: -0.2, reverbSend: 0.06 }),
    drumTrack('cowbell', 'Cowbell', steps, { volume: 0.56, pan: 0.14, reverbSend: 0.08 }),
  ]
}

/** Sessions saved before a drum existed get an empty row for it, after their other drums. */
export function addMissingDrums(project: Project): Project {
  const present = new Set(project.tracks.map((track) => track.drumId))
  const missing = createDrumTracks(project.steps).filter((track) => !present.has(track.drumId))
  if (missing.length === 0) return project
  const at = project.tracks.findLastIndex((track) => track.kind === 'drum') + 1
  return { ...project, tracks: project.tracks.toSpliced(at, 0, ...missing) }
}

const INSTRUMENT_COLORS = ['#a3e635', '#f472b6', '#38bdf8', '#fbbf24', '#34d399', '#c084fc', '#fb7185', '#2dd4bf']

/** The role sets a track's note range, note length, and whether steps can hold chords. */
function roleForVoice(voice: SynthVoice): MelodicRole {
  if (VOICE_GROUPS.Bass.includes(voice)) return 'bass'
  const chordal: SynthVoice[] = ['piano', 'electricPiano', 'organ', 'nylonGuitar', 'strings', 'warmPad', 'choir']
  return chordal.includes(voice) ? 'chords' : 'lead'
}

export function addInstrumentTrack(project: Project, id: string, voice: SynthVoice): Project {
  const added = project.tracks.filter((track) => track.custom).length
  const track: Track = {
    id,
    name: VOICE_LABELS[voice],
    kind: 'melodic',
    color: INSTRUMENT_COLORS[added % INSTRUMENT_COLORS.length],
    role: roleForVoice(voice),
    voice,
    custom: true,
    mixer: defaultMixer({ volume: 0.72, reverbSend: 0.14 }),
    melodicSteps: emptyMelodicSteps(project.steps),
  }
  const at = project.tracks.findLastIndex((item) => item.kind === 'melodic') + 1
  return { ...project, tracks: project.tracks.toSpliced(at || project.tracks.length, 0, track) }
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
      ...createDrumTracks(steps),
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

export const VOICE_LABELS: Record<SynthVoice, string> = {
  saw: 'Saw',
  square: 'Square',
  fmBell: 'FM Bell',
  warmPad: 'Warm Pad',
  pluck: 'Pluck',
  piano: 'Piano',
  electricPiano: 'Electric Piano',
  organ: 'Organ',
  subBass: 'Sub Bass',
  bass808: '808',
  acidBass: 'Acid Bass',
  nylonGuitar: 'Nylon Guitar',
  strings: 'Strings',
  brass: 'Brass',
  flute: 'Flute',
  marimba: 'Marimba',
  kalimba: 'Kalimba',
  supersaw: 'Supersaw',
  choir: 'Choir',
}

export const VOICE_GROUPS: Record<string, SynthVoice[]> = {
  Synth: ['saw', 'square', 'fmBell', 'warmPad', 'pluck', 'supersaw', 'choir'],
  Keys: ['piano', 'electricPiano', 'organ'],
  Bass: ['subBass', 'bass808', 'acidBass'],
  'Guitar & Strings': ['nylonGuitar', 'strings'],
  'Brass & Wind': ['brass', 'flute'],
  Mallets: ['marimba', 'kalimba'],
}
