import { noteName, scaleNotes } from '../music/scales.ts'
import type { DrumId, KeyName, ScaleName } from '../types.ts'

const DRUM_PADS: { id: DrumId; label: string; key: string; color: string }[] = [
  { id: 'kick', label: 'Kick', key: '1', color: '#ff3b5c' },
  { id: 'snare', label: 'Snare', key: '2', color: '#ff8a3d' },
  { id: 'hatClosed', label: 'Hat C', key: '3', color: '#f5d76e' },
  { id: 'hatOpen', label: 'Hat O', key: '4', color: '#c6f54a' },
  { id: 'clap', label: 'Clap', key: '5', color: '#3dffe0' },
  { id: 'rim', label: 'Rim', key: '6', color: '#4dc3ff' },
  { id: 'tomLow', label: 'Tom L', key: '7', color: '#c2410c' },
  { id: 'tomHigh', label: 'Tom H', key: '8', color: '#fb923c' },
  { id: 'crash', label: 'Crash', key: '9', color: '#fde68a' },
  { id: 'ride', label: 'Ride', key: '0', color: '#d9f99d' },
  { id: 'shaker', label: 'Shaker', key: '-', color: '#86efac' },
  { id: 'cowbell', label: 'Cowbell', key: '=', color: '#93c5fd' },
]

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]
const WHITE_KEYS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', '', '', '', '', '', '', '']
const BLACK_KEYS: { offset: number; left: number; key: string }[] = [
  { offset: 1, left: 4.6, key: 'W' },
  { offset: 3, left: 11.3, key: 'E' },
  { offset: 6, left: 24.6, key: 'T' },
  { offset: 8, left: 31.3, key: 'Y' },
  { offset: 10, left: 38.0, key: 'U' },
  { offset: 13, left: 51.3, key: '' },
  { offset: 15, left: 58.0, key: '' },
  { offset: 18, left: 71.3, key: '' },
  { offset: 20, left: 78.0, key: '' },
  { offset: 22, left: 84.6, key: '' },
]

interface PerformancePadsProps {
  keyName: KeyName
  scale: ScaleName
  octave: number
  onOctave: (octave: number) => void
  onDrum: (id: DrumId) => void
  onNote: (midi: number) => void
}

export function PerformancePads({ keyName, scale, octave, onOctave, onDrum, onNote }: PerformancePadsProps) {
  const rootMidi = 12 * (octave + 1)
  const whites = WHITE_OFFSETS.map((offset) => rootMidi + offset)
  const scaleSet = new Set(scaleNotes(keyName, scale, rootMidi, rootMidi + 24))

  return (
    <section className="grid gap-4 rounded-3xl border border-white/8 bg-[#101014] p-4 lg:grid-cols-[280px_1fr]">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.22em] text-[#9a9aa6]">Drum Pads</h2>
          <span className="text-xs text-[#8d8d98]">Keys 1-0, -, =</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {DRUM_PADS.map((pad) => (
            <button
              key={pad.id}
              type="button"
              onClick={() => onDrum(pad.id)}
              className="flex h-20 flex-col items-center justify-center rounded-2xl text-xs font-semibold text-black"
              style={{ background: pad.color, boxShadow: `0 0 18px ${pad.color}55` }}
            >
              {pad.label}
              <span className="text-[10px] opacity-70">{pad.key}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.22em] text-[#9a9aa6]">Keyboard</h2>
          <div className="flex items-center gap-2">
            <button type="button" className="h-9 rounded-xl bg-[#1c1c24] px-3" onClick={() => onOctave(Math.max(2, octave - 1))}>
              Z
            </button>
            <span className="text-sm text-[#c8c8d0]">Oct {octave}</span>
            <button type="button" className="h-9 rounded-xl bg-[#1c1c24] px-3" onClick={() => onOctave(Math.min(6, octave + 1))}>
              X
            </button>
          </div>
        </div>
        <div className="relative h-40 select-none">
          <div className="grid h-full grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
            {whites.map((midi, index) => (
              <button
                key={midi}
                type="button"
                onClick={() => onNote(midi)}
                className={`flex flex-col items-center justify-end rounded-b-2xl border border-white/10 pb-2 text-[10px] font-semibold ${
                  scaleSet.has(midi) ? 'bg-[#f4f4f6] text-black' : 'bg-[#b9b9c2] text-black/45'
                }`}
              >
                <span>{noteName(midi)}</span>
                <span className="uppercase opacity-50">{WHITE_KEYS[index]}</span>
              </button>
            ))}
          </div>
          {BLACK_KEYS.map((black) => {
            const midi = rootMidi + black.offset
            return (
              <button
                key={midi}
                type="button"
                onClick={() => onNote(midi)}
                className={`absolute top-0 h-24 w-[5.2%] rounded-b-xl text-[10px] ${
                  scaleSet.has(midi) ? 'bg-[#111116] text-white' : 'bg-[#2a2a32] text-white/40'
                }`}
                style={{ left: `${black.left}%` }}
              >
                {black.key}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
