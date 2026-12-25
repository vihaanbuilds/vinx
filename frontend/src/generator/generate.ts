import { emptyDrumSteps, emptyMelodicSteps, resizeTrackSteps } from '../music/defaults.ts'
import { chordFromDegree, degreeToMidi, snapToScale } from '../music/scales.ts'
import type {
  DrumId,
  GenerateOptions,
  Genre,
  KeyName,
  MelodicStep,
  Project,
  ScaleName,
  Track,
} from '../types.ts'
import { chance, clamp, pick, rand, randInt } from './rng.ts'

const GENRE_BPM: Record<Genre, [number, number]> = {
  trap: [132, 148],
  lofi: [74, 90],
  synthwave: [100, 118],
  house: [120, 128],
  cyber: [126, 140],
  ambient: [68, 84],
}

const GENRE_SCALE: Record<Genre, ScaleName> = {
  trap: 'minor',
  lofi: 'dorian',
  synthwave: 'minor',
  house: 'minor',
  cyber: 'harmonicMinor',
  ambient: 'pentatonicMinor',
}

const PROGRESSIONS: Record<Genre, number[][]> = {
  trap: [
    [0, 5, 2, 6],
    [0, 6, 5, 6],
    [0, 3, 5, 4],
  ],
  lofi: [
    [1, 4, 0, 5],
    [0, 3, 6, 2],
    [0, 5, 3, 4],
  ],
  synthwave: [
    [0, 5, 2, 6],
    [0, 3, 5, 4],
    [5, 3, 0, 4],
  ],
  house: [
    [0, 6, 5, 6],
    [0, 5, 3, 4],
    [0, 3, 4, 0],
  ],
  cyber: [
    [0, 0, 5, 6],
    [0, 6, 0, 5],
    [0, 1, 5, 6],
  ],
  ambient: [
    [0, 2, 6, 3],
    [0, 5, 3, 6],
    [0, 3, 0, 4],
  ],
}

export function generateIntoProject(project: Project, options: GenerateOptions): Project {
  const energy = clamp(options.energy, 0, 1)
  const next: Project = {
    ...project,
    tracks: project.tracks.map((track) => ({
      ...track,
      mixer: { ...track.mixer },
      drumSteps: track.drumSteps?.map((step) => ({ ...step })),
      melodicSteps: track.melodicSteps?.map((step) => ({ notes: [...step.notes], velocity: step.velocity })),
    })),
  }

  if (!options.keepBpm && (options.target === 'full' || options.target === 'drums')) {
    const [min, max] = GENRE_BPM[options.genre]
    next.bpm = randInt(min, max)
  }

  if (options.target === 'full') {
    next.scale = GENRE_SCALE[options.genre]
    next.swing = options.genre === 'lofi' ? rand(0.18, 0.32) : options.genre === 'trap' ? rand(0.04, 0.12) : rand(0.02, 0.1)
  }

  const progression = pick(PROGRESSIONS[options.genre])
  const wants = (part: GenerateOptions['target'] | 'full') => options.target === 'full' || options.target === part

  if (wants('drums') || options.target === 'full') writeDrums(next, options.genre, energy)
  if (wants('chords') || options.target === 'full') writeChords(next, progression, options.genre, energy)
  if (wants('bass') || options.target === 'full') writeBass(next, progression, options.genre, energy)
  if (wants('lead') || options.target === 'full') writeLead(next, progression, options.genre, energy)

  // Regenerating one part must not undo the sounds picked for the others.
  if (options.target === 'full') applyGenreVoices(next, options.genre)
  return next
}

/** Other drums are left for the user to program. */
const GENERATED_DRUMS: DrumId[] = ['kick', 'snare', 'hatClosed', 'hatOpen', 'clap', 'rim']

function writeDrums(project: Project, genre: Genre, energy: number): void {
  const steps = project.steps
  for (const track of project.tracks) {
    if (!track.drumId || !GENERATED_DRUMS.includes(track.drumId)) continue
    track.drumSteps = emptyDrumSteps(steps)
  }

  const set = (id: DrumId, step: number, velocity = 0.9) => {
    const track = project.tracks.find((item) => item.drumId === id)
    if (!track?.drumSteps || step < 0 || step >= steps) return
    track.drumSteps[step] = { on: true, velocity }
  }

  if (genre === 'trap') {
    for (let bar = 0; bar < steps; bar += 16) {
      set('kick', bar + 0, 1)
      set('kick', bar + 7, 0.86)
      if (energy > 0.45) set('kick', bar + 10, 0.8)
      set('snare', bar + 8, 0.95)
      set('clap', bar + 8, 0.7)
      for (let i = 0; i < 16; i += 1) {
        if (i % 2 === 0 || energy > 0.55) set('hatClosed', bar + i, i % 4 === 0 ? 0.7 : 0.48)
      }
      if (energy > 0.6) {
        set('hatClosed', bar + 13, 0.4)
        set('hatClosed', bar + 14, 0.55)
        set('hatClosed', bar + 15, 0.75)
      }
      if (chance(0.7)) set('hatOpen', bar + 14, 0.55)
      if (energy > 0.5 && chance(0.6)) set('rim', bar + 4, 0.5)
    }
  } else if (genre === 'lofi') {
    for (let bar = 0; bar < steps; bar += 16) {
      set('kick', bar + 0, 0.92)
      set('kick', bar + 10, 0.7)
      set('snare', bar + 4, 0.78)
      set('snare', bar + 12, 0.82)
      set('rim', bar + 4, 0.4)
      set('rim', bar + 12, 0.42)
      for (let i = 0; i < 16; i += 2) set('hatClosed', bar + i, i % 4 === 0 ? 0.5 : 0.34)
      if (energy > 0.5) set('hatOpen', bar + 14, 0.4)
    }
  } else if (genre === 'synthwave') {
    for (let bar = 0; bar < steps; bar += 16) {
      set('kick', bar + 0, 1)
      set('kick', bar + 8, 0.95)
      if (energy > 0.6) set('kick', bar + 10, 0.7)
      set('snare', bar + 4, 0.88)
      set('snare', bar + 12, 0.9)
      set('clap', bar + 4, 0.55)
      set('clap', bar + 12, 0.58)
      for (let i = 0; i < 16; i += 2) set('hatClosed', bar + i, 0.5)
      set('hatOpen', bar + 6, 0.48)
      set('hatOpen', bar + 14, 0.5)
    }
  } else if (genre === 'house') {
    for (let i = 0; i < steps; i += 4) set('kick', i, 1)
    for (let i = 4; i < steps; i += 8) {
      set('clap', i, 0.86)
      set('snare', i, 0.45)
    }
    for (let i = 2; i < steps; i += 4) set('hatOpen', i, 0.55)
    for (let i = 0; i < steps; i += 1) {
      if (i % 2 === 1 || energy > 0.5) set('hatClosed', i, i % 2 === 0 ? 0.42 : 0.58)
    }
    if (energy > 0.55) {
      for (let i = 7; i < steps; i += 8) set('rim', i, 0.45)
    }
  } else if (genre === 'cyber') {
    for (let i = 0; i < steps; i += 4) set('kick', i, 1)
    for (let bar = 0; bar < steps; bar += 16) {
      set('kick', bar + 14, 0.8)
      set('snare', bar + 4, 0.9)
      set('snare', bar + 12, 0.92)
      set('clap', bar + 12, 0.6)
    }
    for (let i = 0; i < steps; i += 1) set('hatClosed', i, i % 4 === 0 ? 0.62 : 0.4)
    if (energy > 0.5) {
      for (let i = 6; i < steps; i += 8) set('hatOpen', i, 0.5)
    }
  } else {
    for (let bar = 0; bar < steps; bar += 16) {
      set('kick', bar + 0, 0.7)
      if (energy > 0.4) set('rim', bar + 8, 0.35)
      if (energy > 0.55) set('hatClosed', bar + 10, 0.28)
      if (chance(0.5)) set('hatOpen', bar + 14, 0.25)
    }
  }

  if (energy > 0.75) {
    const hat = project.tracks.find((item) => item.drumId === 'hatClosed')
    if (hat?.drumSteps) {
      for (let i = 0; i < steps; i += 1) {
        if (!hat.drumSteps[i].on && chance(0.25)) hat.drumSteps[i] = { on: true, velocity: 0.32 }
      }
    }
  }
}

function writeChords(project: Project, progression: number[], genre: Genre, energy: number): void {
  const track = project.tracks.find((item) => !item.custom && item.role === 'chords')
  if (!track) return
  const steps = project.steps
  const events = emptyMelodicSteps(steps)
  const hold = genre === 'ambient' || genre === 'lofi' ? 8 : 4
  const seventh = genre === 'lofi' || genre === 'ambient'
  for (let i = 0; i < steps; i += hold) {
    const degree = progression[Math.floor(i / hold) % progression.length] ?? 0
    const notes = chordFromDegree(project.key, project.scale, degree, 52, seventh)
    events[i] = { notes, velocity: 0.72 + energy * 0.12 }
    if (genre === 'house' && energy > 0.55 && i + 2 < steps) {
      events[i + 2] = { notes: notes.map((note) => note + 12), velocity: 0.45 }
    }
  }
  track.melodicSteps = events
}

function writeBass(project: Project, progression: number[], genre: Genre, energy: number): void {
  const track = project.tracks.find((item) => !item.custom && item.role === 'bass')
  if (!track) return
  const steps = project.steps
  const events = emptyMelodicSteps(steps)
  const hold = genre === 'trap' || genre === 'ambient' ? 8 : 4

  for (let i = 0; i < steps; i += 1) {
    const degree = progression[Math.floor(i / hold) % progression.length] ?? 0
    const root = degreeToMidi(project.key, project.scale, degree, 36)
    const fifth = snapToScale(root + 7, project.key, project.scale)
    const octave = root + 12

    if (genre === 'trap') {
      if (i % 8 === 0) events[i] = { notes: [root], velocity: 0.95 }
      else if (energy > 0.5 && i % 8 === 6) events[i] = { notes: [root], velocity: 0.7 }
    } else if (genre === 'house' || genre === 'cyber') {
      if (i % 2 === 0) events[i] = { notes: [i % 4 === 0 ? root : octave], velocity: i % 4 === 0 ? 0.9 : 0.7 }
    } else if (genre === 'lofi') {
      if (i % 4 === 0) events[i] = { notes: [root], velocity: 0.8 }
      else if (i % 8 === 6) events[i] = { notes: [fifth], velocity: 0.6 }
    } else if (genre === 'synthwave') {
      if (i % 2 === 0) events[i] = { notes: [i % 4 === 2 ? octave : root], velocity: 0.82 }
    } else if (i % 8 === 0) {
      events[i] = { notes: [root], velocity: 0.7 }
    }
  }
  track.melodicSteps = events
}

function writeLead(project: Project, progression: number[], genre: Genre, energy: number): void {
  const track = project.tracks.find((item) => !item.custom && item.role === 'lead')
  if (!track) return
  const steps = project.steps
  const events = emptyMelodicSteps(steps)
  const density = genre === 'ambient' ? 0.18 + energy * 0.2 : 0.28 + energy * 0.4
  const motif = buildMotif(project.key, project.scale, progression, genre)

  for (let i = 0; i < steps; i += 1) {
    const strong = i % 4 === 0
    if (!strong && !chance(density)) continue
    if (genre === 'ambient' && !chance(0.45)) continue
    const note = motif[i % motif.length] ?? motif[0]
    if (note === undefined) continue
    const chordDegree = progression[Math.floor(i / 4) % progression.length] ?? 0
    const chordTones = chordFromDegree(project.key, project.scale, chordDegree, 64, false)
    const chosen = strong ? pick(chordTones) : snapToScale(note, project.key, project.scale)
    events[i] = { notes: [chosen], velocity: strong ? 0.86 : 0.62 + energy * 0.15 }
  }

  if (genre === 'synthwave' || genre === 'cyber') {
    for (let i = 0; i < steps; i += 2) {
      if (events[i].notes.length === 0 && chance(0.55 + energy * 0.2)) {
        const degree = progression[Math.floor(i / 4) % progression.length] ?? 0
        events[i] = {
          notes: [degreeToMidi(project.key, project.scale, degree + (i % 8 === 0 ? 7 : 4), 72)],
          velocity: 0.58,
        }
      }
    }
  }

  track.melodicSteps = events
}

function buildMotif(key: KeyName, scale: ScaleName, progression: number[], genre: Genre): number[] {
  const contour = genre === 'ambient' ? [0, 2, 4, 2] : genre === 'trap' ? [0, 0, 4, 2, 5, 4, 2, 0] : [0, 2, 4, 5, 4, 2, 7, 4]
  return contour.map((offset, index) => {
    const degree = (progression[Math.floor(index / 2) % progression.length] ?? 0) + offset
    return degreeToMidi(key, scale, degree, 72)
  })
}

function applyGenreVoices(project: Project, genre: Genre): void {
  const bass = project.tracks.find((track) => !track.custom && track.role === 'bass')
  const lead = project.tracks.find((track) => !track.custom && track.role === 'lead')
  const chords = project.tracks.find((track) => !track.custom && track.role === 'chords')
  if (bass) bass.voice = genre === 'trap' || genre === 'house' ? 'saw' : genre === 'lofi' ? 'square' : 'saw'
  if (lead) {
    lead.voice = genre === 'ambient' ? 'fmBell' : genre === 'lofi' ? 'pluck' : genre === 'synthwave' ? 'saw' : 'pluck'
  }
  if (chords) chords.voice = genre === 'cyber' ? 'saw' : 'warmPad'
}

export function remixTrackVelocities(track: Track): Track {
  if (track.drumSteps) {
    return {
      ...track,
      drumSteps: track.drumSteps.map((step) =>
        step.on ? { ...step, velocity: clamp(step.velocity + rand(-0.08, 0.08), 0.25, 1) } : step,
      ),
    }
  }
  if (track.melodicSteps) {
    return {
      ...track,
      melodicSteps: track.melodicSteps.map((step: MelodicStep) =>
        step.notes.length ? { ...step, velocity: clamp(step.velocity + rand(-0.08, 0.08), 0.3, 1) } : step,
      ),
    }
  }
  return track
}

export function ensureStepCount(project: Project): Project {
  return {
    ...project,
    tracks: project.tracks.map((track) => resizeTrackSteps(track, project.steps)),
  }
}
