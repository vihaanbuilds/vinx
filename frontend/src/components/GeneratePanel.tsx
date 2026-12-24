import { useState } from 'react'
import { GENRE_LABELS } from '../music/defaults.ts'
import { GENRES, GENERATE_TARGETS } from '../types.ts'
import type { GenerateOptions, GenerateTarget, Genre } from '../types.ts'

interface GeneratePanelProps {
  onGenerate: (options: GenerateOptions) => void
}

const TARGET_LABELS: Record<GenerateTarget, string> = {
  full: 'Full Song',
  drums: 'Drums',
  bass: 'Bass',
  chords: 'Chords',
  lead: 'Lead',
}

export function GeneratePanel({ onGenerate }: GeneratePanelProps) {
  const [genre, setGenre] = useState<Genre>('synthwave')
  const [target, setTarget] = useState<GenerateTarget>('full')
  const [energy, setEnergy] = useState(0.62)
  const [keepBpm, setKeepBpm] = useState(false)

  return (
    <section className="rounded-3xl border border-white/8 bg-[#101014] p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.22em] text-[#9a9aa6]">Auto-Generate</h2>
          <p className="mt-1 text-sm text-[#c8c8d0]">
            Instant offline grooves, locked basslines, and scale-aware melodies. Works with no network.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onGenerate({ genre, target, energy, keepBpm })}
          className="h-12 rounded-2xl bg-[#e82127] px-6 text-base font-semibold text-white shadow-[0_0_24px_rgba(232,33,39,0.35)]"
        >
          Generate
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {GENRES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setGenre(item)}
            className={`h-10 rounded-full px-4 text-sm font-semibold ${
              genre === item ? 'bg-white text-black' : 'bg-[#1c1c24] text-[#d0d0d8]'
            }`}
          >
            {GENRE_LABELS[item]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex rounded-2xl bg-[#18181f] p-1">
          {GENERATE_TARGETS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTarget(item)}
              className={`h-9 rounded-xl px-3 text-sm font-semibold ${
                target === item ? 'bg-[#3dffe0] text-black' : 'text-[#c8c8d0]'
              }`}
            >
              {TARGET_LABELS[item]}
            </button>
          ))}
        </div>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">
          Energy / Density {Math.round(energy * 100)}
          <input
            type="range"
            min={10}
            max={100}
            value={Math.round(energy * 100)}
            onChange={(event) => setEnergy(Number(event.target.value) / 100)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-[#c8c8d0]">
          <input type="checkbox" checked={keepBpm} onChange={(event) => setKeepBpm(event.target.checked)} />
          Keep current BPM
        </label>
      </div>
    </section>
  )
}
