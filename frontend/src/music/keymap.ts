import type { DrumId } from '../types.ts'

export const KEYBOARD_MAP: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
}

export const DRUM_KEY_MAP: Record<string, DrumId> = {
  '1': 'kick',
  '2': 'snare',
  '3': 'hatClosed',
  '4': 'hatOpen',
  '5': 'clap',
  '6': 'rim',
  '7': 'tomLow',
  '8': 'tomHigh',
  '9': 'crash',
  '0': 'ride',
  '-': 'shaker',
  '=': 'cowbell',
}
