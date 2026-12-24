import type { KeyName, ScaleName } from '../types.ts'
import { KEYS } from '../types.ts'

export const SCALE_INTERVALS: Record<ScaleName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  pentatonicMinor: [0, 3, 5, 7, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
}

export const SCALE_LABELS: Record<ScaleName, string> = {
  major: 'Major',
  minor: 'Minor',
  dorian: 'Dorian',
  mixolydian: 'Mixolydian',
  pentatonicMinor: 'Pent. Minor',
  pentatonicMajor: 'Pent. Major',
  harmonicMinor: 'Harm. Minor',
}

export function keyIndex(key: KeyName): number {
  return KEYS.indexOf(key)
}

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export function noteName(midi: number): string {
  const names = KEYS
  const pc = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return `${names[pc]}${octave}`
}

export function scaleNotes(key: KeyName, scale: ScaleName, lowMidi: number, highMidi: number): number[] {
  const root = keyIndex(key)
  const intervals = SCALE_INTERVALS[scale]
  const notes: number[] = []
  for (let midi = lowMidi; midi <= highMidi; midi += 1) {
    const degree = ((midi % 12) - root + 12) % 12
    if (intervals.includes(degree)) notes.push(midi)
  }
  return notes
}

export function snapToScale(midi: number, key: KeyName, scale: ScaleName): number {
  const notes = scaleNotes(key, scale, midi - 12, midi + 12)
  let best = notes[0] ?? midi
  let bestDist = Math.abs(best - midi)
  for (const note of notes) {
    const dist = Math.abs(note - midi)
    if (dist < bestDist) {
      best = note
      bestDist = dist
    }
  }
  return best
}

export function degreeToMidi(key: KeyName, scale: ScaleName, degree: number, octaveMidi: number): number {
  const intervals = SCALE_INTERVALS[scale]
  const len = intervals.length
  const oct = Math.floor(degree / len)
  const idx = ((degree % len) + len) % len
  const rootPc = keyIndex(key)
  const base = octaveMidi - (((octaveMidi % 12) - rootPc + 12) % 12)
  return base + oct * 12 + intervals[idx]
}

export function chordFromDegree(
  key: KeyName,
  scale: ScaleName,
  degree: number,
  octaveMidi: number,
  seventh = false,
): number[] {
  const tones = [0, 2, 4]
  if (seventh) tones.push(6)
  return tones.map((offset) => degreeToMidi(key, scale, degree + offset, octaveMidi))
}
