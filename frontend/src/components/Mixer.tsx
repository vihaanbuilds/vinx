import type { MixerState, Project, SynthVoice, Track } from '../types.ts'
import { VoiceOptions } from './VoiceOptions.tsx'

interface MixerProps {
  project: Project
  selectedTrackId: string
  onSelect: (id: string) => void
  onMixer: (trackId: string, patch: Partial<MixerState>) => void
  onClear: (trackId: string) => void
  onVoice: (trackId: string, voice: SynthVoice) => void
  onRemove: (trackId: string) => void
}

export function Mixer({ project, selectedTrackId, onSelect, onMixer, onClear, onVoice, onRemove }: MixerProps) {
  return (
    <section className="rounded-3xl border border-white/8 bg-[#101014] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-[0.22em] text-[#9a9aa6]">Mixer</h2>
        <p className="text-xs text-[#9a9aa6]">Volume, pan, mute, solo, filter, reverb, delay</p>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {project.tracks.map((track) => (
          <MixerStrip
            key={track.id}
            track={track}
            selected={track.id === selectedTrackId}
            onSelect={onSelect}
            onMixer={onMixer}
            onClear={onClear}
            onVoice={onVoice}
            onRemove={onRemove}
          />
        ))}
      </div>
    </section>
  )
}

function MixerStrip({
  track,
  selected,
  onSelect,
  onMixer,
  onClear,
  onVoice,
  onRemove,
}: {
  track: Track
  selected: boolean
  onSelect: (id: string) => void
  onMixer: (trackId: string, patch: Partial<MixerState>) => void
  onClear: (trackId: string) => void
  onVoice: (trackId: string, voice: SynthVoice) => void
  onRemove: (trackId: string) => void
}) {
  return (
    <div
      className={`w-[132px] shrink-0 rounded-2xl border p-3 ${selected ? 'border-white/30 bg-[#18181f]' : 'border-white/8 bg-[#0c0c10]'}`}
    >
      <button type="button" onClick={() => onSelect(track.id)} className="mb-2 w-full text-left">
        <div className="mb-1 h-1.5 rounded-full" style={{ background: track.color }} />
        <div className="truncate text-sm font-semibold">{track.name}</div>
      </button>
      {track.kind === 'melodic' && (
        <select
          value={track.voice}
          onChange={(event) => {
            onVoice(track.id, event.target.value as SynthVoice)
            event.target.blur() // give the keyboard back to the synth keys
          }}
          aria-label={`${track.name} sound`}
          className="mb-2 h-8 w-full rounded-lg border border-white/10 bg-[#121218] px-2 text-xs"
        >
          <VoiceOptions />
        </select>
      )}
      <Slider label="Vol" value={track.mixer.volume} onChange={(volume) => onMixer(track.id, { volume })} />
      <Slider label="Pan" value={(track.mixer.pan + 1) / 2} onChange={(value) => onMixer(track.id, { pan: value * 2 - 1 })} />
      <Slider label="Filt" value={track.mixer.filter} onChange={(filter) => onMixer(track.id, { filter })} />
      <Slider label="Rev" value={track.mixer.reverbSend} onChange={(reverbSend) => onMixer(track.id, { reverbSend })} />
      <Slider label="Dly" value={track.mixer.delaySend} onChange={(delaySend) => onMixer(track.id, { delaySend })} />
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => onMixer(track.id, { mute: !track.mixer.mute })}
          className={`h-8 rounded-lg text-xs font-semibold ${track.mixer.mute ? 'bg-[#e82127] text-white' : 'bg-[#1c1c24]'}`}
        >
          Mute
        </button>
        <button
          type="button"
          onClick={() => onMixer(track.id, { solo: !track.mixer.solo })}
          className={`h-8 rounded-lg text-xs font-semibold ${track.mixer.solo ? 'bg-[#f5d76e] text-black' : 'bg-[#1c1c24]'}`}
        >
          Solo
        </button>
      </div>
      <button
        type="button"
        onClick={() => onClear(track.id)}
        className="mt-1 h-8 w-full rounded-lg bg-[#1c1c24] text-xs font-semibold text-[#c8c8d0]"
      >
        Clear
      </button>
      {track.custom && (
        <button
          type="button"
          onClick={() => onRemove(track.id)}
          className="mt-1 h-8 w-full rounded-lg bg-[#1c1c24] text-xs font-semibold text-[#ff6b70]"
        >
          Remove
        </button>
      )}
    </div>
  )
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[#8d8d98]">
      {label}
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
        className="mt-1 w-full"
      />
    </label>
  )
}
