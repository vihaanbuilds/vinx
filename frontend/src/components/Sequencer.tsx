import { noteName, scaleNotes } from '../music/scales.ts'
import { VOICE_LABELS } from '../music/defaults.ts'
import type { Project, SynthVoice, Track } from '../types.ts'
import { VoiceOptions } from './VoiceOptions.tsx'
import { Waveform } from './Waveform.tsx'

interface SequencerProps {
  project: Project
  currentStep: number
  playing: boolean
  selectedTrackId: string
  onSelect: (id: string) => void
  onToggleDrum: (trackId: string, step: number) => void
  onToggleNote: (trackId: string, step: number, midi: number) => void
  onAddInstrument: (voice: SynthVoice) => void
}

export function Sequencer({
  project,
  currentStep,
  playing,
  selectedTrackId,
  onSelect,
  onToggleDrum,
  onToggleNote,
  onAddInstrument,
}: SequencerProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-white/8 bg-[#101014]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.22em] text-[#9a9aa6]">Sequencer</h2>
        <p className="text-xs text-[#9a9aa6]">Click steps to write. Melodic rows stay locked to the current scale.</p>
        <select
          value=""
          onChange={(event) => {
            onAddInstrument(event.target.value as SynthVoice)
            event.target.blur() // give the keyboard back to the synth keys
          }}
          aria-label="Add instrument"
          className="h-9 rounded-xl border border-white/10 bg-[#1c1c24] px-3 text-sm font-semibold"
        >
          <option value="" disabled>
            + Add instrument
          </option>
          <VoiceOptions />
        </select>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[860px] p-3">
          {project.tracks.map((track) => (
            <TrackLane
              key={track.id}
              track={track}
              project={project}
              currentStep={currentStep}
              playing={playing}
              selected={track.id === selectedTrackId}
              onSelect={onSelect}
              onToggleDrum={onToggleDrum}
              onToggleNote={onToggleNote}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function TrackLane({
  track,
  project,
  currentStep,
  playing,
  selected,
  onSelect,
  onToggleDrum,
  onToggleNote,
}: {
  track: Track
  project: Project
  currentStep: number
  playing: boolean
  selected: boolean
  onSelect: (id: string) => void
  onToggleDrum: (trackId: string, step: number) => void
  onToggleNote: (trackId: string, step: number, midi: number) => void
}) {
  const notes =
    track.role === 'bass'
      ? scaleNotes(project.key, project.scale, 36, 52)
      : track.role === 'chords'
        ? scaleNotes(project.key, project.scale, 48, 67)
        : scaleNotes(project.key, project.scale, 60, 79)

  return (
    <div
      className={`mb-2 rounded-2xl border p-2 ${selected ? 'border-white/25 bg-white/4' : 'border-white/6 bg-[#0c0c10]'}`}
    >
      <div className="mb-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onSelect(track.id)}
          className="flex min-w-36 items-center gap-2 text-left"
        >
          <span className="h-3 w-3 rounded-full" style={{ background: track.color, boxShadow: `0 0 12px ${track.color}` }} />
          <span className="text-sm font-semibold">{track.name}</span>
        </button>
        {track.voice && (
          <span className="text-xs uppercase tracking-[0.16em] text-[#9a9aa6]">{VOICE_LABELS[track.voice]}</span>
        )}
        {track.kind === 'stem' && (
          <span className="text-xs text-[#9a9aa6]">{track.stem ? `${track.stem.duration.toFixed(1)}s clip` : 'Empty stem'}</span>
        )}
      </div>

      {track.kind === 'drum' && (
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${project.steps}, minmax(0, 1fr))` }}>
          {Array.from({ length: project.steps }, (_, step) => {
            const on = track.drumSteps?.[step]?.on
            const active = playing && currentStep === step
            return (
              <button
                key={step}
                type="button"
                onClick={() => onToggleDrum(track.id, step)}
                className="h-10 rounded-lg border transition"
                style={{
                  borderColor: active ? '#fff' : step % 4 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)',
                  background: on ? track.color : active ? 'rgba(255,255,255,0.12)' : '#17171d',
                  boxShadow: on ? `0 0 14px ${track.color}66` : undefined,
                }}
                aria-label={`${track.name} step ${step + 1}`}
              />
            )
          })}
        </div>
      )}

      {track.kind === 'melodic' && (
        <div className="space-y-1">
          {[...notes].reverse().map((midi) => (
            <div key={midi} className="grid items-center gap-1" style={{ gridTemplateColumns: `42px repeat(${project.steps}, minmax(0, 1fr))` }}>
              <span className="pr-1 text-right font-mono text-[10px] text-[#8d8d98]">{noteName(midi)}</span>
              {Array.from({ length: project.steps }, (_, step) => {
                const on = track.melodicSteps?.[step]?.notes.includes(midi)
                const active = playing && currentStep === step
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => onToggleNote(track.id, step, midi)}
                    className="h-5 rounded-md border"
                    style={{
                      borderColor: active ? '#fff' : 'rgba(255,255,255,0.05)',
                      background: on ? track.color : active ? 'rgba(255,255,255,0.1)' : '#16161c',
                    }}
                    aria-label={`${track.name} ${noteName(midi)} step ${step + 1}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      )}

      {track.kind === 'stem' && (
        <div className="rounded-xl bg-[#0a0a0e] px-2 py-2">
          {track.stem ? (
            <Waveform
              peaks={track.stem.waveform}
              color={track.color}
              progress={playing ? (currentStep + 1) / project.steps : 0}
              height={52}
            />
          ) : (
            <div className="flex h-[52px] items-center justify-center text-sm text-[#8d8d98]">
              Drop an AI clip here from the AI Audio panel, or import a WAV.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
