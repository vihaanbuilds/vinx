import { KEYS, SCALE_NAMES } from '../types.ts'
import type { KeyName, Project, ScaleName } from '../types.ts'
import { SCALE_LABELS } from '../music/scales.ts'

interface TransportBarProps {
  project: Project
  playing: boolean
  recording: boolean
  onPlay: () => void
  onStop: () => void
  onRecord: () => void
  onChange: (patch: Partial<Project>) => void
  onSteps: (steps: 16 | 32) => void
}

export function TransportBar({
  project,
  playing,
  recording,
  onPlay,
  onStop,
  onRecord,
  onChange,
  onSteps,
}: TransportBarProps) {
  return (
    <section className="rounded-3xl border border-white/8 bg-[#101014] p-4 shadow-[0_0_40px_rgba(232,33,39,0.08)]">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onPlay}
          className={`h-14 min-w-24 rounded-2xl px-5 text-lg font-semibold tracking-wide ${
            playing ? 'bg-white text-black' : 'bg-[#e82127] text-white'
          }`}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          onClick={onStop}
          className="h-14 min-w-20 rounded-2xl bg-[#1c1c24] px-5 text-lg font-semibold text-white"
        >
          Stop
        </button>
        <button
          type="button"
          onClick={onRecord}
          className={`h-14 min-w-24 rounded-2xl px-5 text-lg font-semibold ${
            recording ? 'bg-[#ff3b5c] text-white shadow-[0_0_24px_rgba(255,59,92,0.45)]' : 'bg-[#1c1c24] text-white'
          }`}
        >
          Record
        </button>
        <button
          type="button"
          onClick={() => onChange({ metronome: !project.metronome })}
          className={`h-14 rounded-2xl px-5 text-base font-semibold ${
            project.metronome ? 'bg-[#f5d76e] text-black' : 'bg-[#1c1c24] text-white'
          }`}
        >
          Metro
        </button>

        <label className="ml-auto flex min-w-48 flex-1 flex-col gap-1 text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">
          BPM {project.bpm}
          <input
            type="range"
            min={60}
            max={180}
            value={project.bpm}
            onChange={(event) => onChange({ bpm: Number(event.target.value) })}
          />
        </label>
        <label className="flex min-w-36 flex-col gap-1 text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">
          Swing {Math.round(project.swing * 100)}
          <input
            type="range"
            min={0}
            max={60}
            value={Math.round(project.swing * 100)}
            onChange={(event) => onChange({ swing: Number(event.target.value) / 100 })}
          />
        </label>
        <label className="flex min-w-36 flex-col gap-1 text-xs uppercase tracking-[0.18em] text-[#9a9aa6]">
          Master {Math.round(project.masterVolume * 100)}
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(project.masterVolume * 100)}
            onChange={(event) => onChange({ masterVolume: Number(event.target.value) / 100 })}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <select
          value={project.key}
          onChange={(event) => onChange({ key: event.target.value as KeyName })}
          className="h-12 rounded-2xl border border-white/10 bg-[#18181f] px-4 text-base text-white"
        >
          {KEYS.map((key) => (
            <option key={key} value={key}>
              Key {key}
            </option>
          ))}
        </select>
        <select
          value={project.scale}
          onChange={(event) => onChange({ scale: event.target.value as ScaleName })}
          className="h-12 rounded-2xl border border-white/10 bg-[#18181f] px-4 text-base text-white"
        >
          {SCALE_NAMES.map((scale) => (
            <option key={scale} value={scale}>
              {SCALE_LABELS[scale]}
            </option>
          ))}
        </select>
        <div className="flex rounded-2xl bg-[#18181f] p-1">
          {([16, 32] as const).map((steps) => (
            <button
              key={steps}
              type="button"
              onClick={() => onSteps(steps)}
              className={`h-10 min-w-16 rounded-xl px-4 text-sm font-semibold ${
                project.steps === steps ? 'bg-white text-black' : 'text-[#c8c8d0]'
              }`}
            >
              {steps}
            </button>
          ))}
        </div>
        <p className="text-sm text-[#9a9aa6]">Bar / loop length in 16th-note steps</p>
      </div>
    </section>
  )
}
