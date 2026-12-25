import { useEffect, useRef, useState } from 'react'
import { AiAudioDrawer } from './components/AiAudioDrawer.tsx'
import { GeneratePanel } from './components/GeneratePanel.tsx'
import { Mixer } from './components/Mixer.tsx'
import { PerformancePads } from './components/PerformancePads.tsx'
import { DRUM_KEY_MAP, KEYBOARD_MAP } from './music/keymap.ts'
import { Sequencer } from './components/Sequencer.tsx'
import { TransportBar } from './components/TransportBar.tsx'
import { useStudio } from './state/useStudio.ts'

export default function App() {
  const studio = useStudio()
  const [aiOpen, setAiOpen] = useState(false)
  const importRef = useRef<HTMLInputElement | null>(null)
  const wavRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.repeat) return
      // Leave browser shortcuts such as Cmd+- and Cmd+= (zoom) alone.
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === ' ') {
        event.preventDefault()
        void studio.togglePlay()
        return
      }
      if (key === 'r') {
        studio.toggleRecord()
        return
      }
      if (key === 'z') {
        studio.setOctave(Math.max(2, studio.octave - 1))
        return
      }
      if (key === 'x') {
        studio.setOctave(Math.min(6, studio.octave + 1))
        return
      }
      const drum = DRUM_KEY_MAP[key]
      if (drum) {
        void studio.playDrumPad(drum)
        return
      }
      const interval = KEYBOARD_MAP[key]
      if (interval !== undefined) {
        const root = 12 * (studio.octave + 1)
        void studio.playNote(root + interval)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [studio])

  return (
    <div className="trax-grid min-h-screen bg-[#050507] text-[#f4f4f6]">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 md:px-6">
        <header className="flex flex-wrap items-center gap-3 rounded-3xl border border-white/8 bg-[#101014] px-4 py-3">
          <div className="mr-auto">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-end justify-center gap-0.5 rounded-xl bg-black px-1.5 py-2">
                <span className="h-3 w-1 rounded-full bg-[#ff3b5c]" />
                <span className="h-5 w-1 rounded-full bg-[#3dffe0]" />
                <span className="h-4 w-1 rounded-full bg-[#f5d76e]" />
                <span className="h-6 w-1 rounded-full bg-[#7a5cff]" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-wide">TRAX Studio</h1>
                <p className="text-xs uppercase tracking-[0.2em] text-[#9a9aa6]">Local music lab · offline first</p>
              </div>
            </div>
          </div>
          <input
            value={studio.project.name}
            onChange={(event) => studio.updateProject((current) => ({ ...current, name: event.target.value }))}
            className="h-11 min-w-48 rounded-2xl border border-white/10 bg-[#18181f] px-4 text-sm"
          />
          <button type="button" onClick={() => setAiOpen(true)} className="h-11 rounded-2xl bg-[#1c1c24] px-4 text-sm font-semibold">
            AI Audio
          </button>
          <button type="button" onClick={() => void studio.exportWav()} className="h-11 rounded-2xl bg-[#1c1c24] px-4 text-sm font-semibold">
            Export WAV
          </button>
          <button type="button" onClick={() => void studio.exportJson()} className="h-11 rounded-2xl bg-[#1c1c24] px-4 text-sm font-semibold">
            Save JSON
          </button>
          <button type="button" onClick={() => importRef.current?.click()} className="h-11 rounded-2xl bg-[#1c1c24] px-4 text-sm font-semibold">
            Load JSON
          </button>
          <button type="button" onClick={() => wavRef.current?.click()} className="h-11 rounded-2xl bg-[#1c1c24] px-4 text-sm font-semibold">
            Import WAV
          </button>
          <button type="button" onClick={studio.newProject} className="h-11 rounded-2xl bg-[#e82127] px-4 text-sm font-semibold">
            New
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void studio.importJson(file)
              event.target.value = ''
            }}
          />
          <input
            ref={wavRef}
            type="file"
            accept="audio/wav,audio/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void studio.addGeneratedClip(file, file.name.replace(/\.[^.]+$/, ''))
              event.target.value = ''
            }}
          />
        </header>

        <TransportBar
          project={studio.project}
          playing={studio.playing}
          recording={studio.recording}
          onPlay={() => void studio.togglePlay()}
          onStop={studio.stop}
          onRecord={studio.toggleRecord}
          onChange={(patch) => studio.updateProject((current) => ({ ...current, ...patch }))}
          onSteps={studio.setSteps}
        />

        <GeneratePanel onGenerate={studio.generate} />

        <Sequencer
          project={studio.project}
          currentStep={studio.currentStep}
          playing={studio.playing}
          selectedTrackId={studio.selectedTrackId}
          onSelect={studio.setSelectedTrackId}
          onToggleDrum={studio.toggleDrumStep}
          onToggleNote={studio.toggleMelodicNote}
          onAddInstrument={studio.addInstrument}
        />

        <Mixer
          project={studio.project}
          selectedTrackId={studio.selectedTrackId}
          onSelect={studio.setSelectedTrackId}
          onMixer={studio.setMixer}
          onClear={(id) => void studio.clearTrack(id)}
          onVoice={studio.setVoice}
          onRemove={studio.removeInstrument}
        />

        <PerformancePads
          keyName={studio.project.key}
          scale={studio.project.scale}
          octave={studio.octave}
          onOctave={studio.setOctave}
          onDrum={(id) => void studio.playDrumPad(id)}
          onNote={(midi) => void studio.playNote(midi)}
        />

        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pb-4 text-xs text-[#8d8d98]">
          <span>{studio.status}</span>
          <span>Space play · R record · 1-0 - = drums · A-K keys · Z/X octave · autosaves locally</span>
        </footer>
      </div>

      <AiAudioDrawer
        open={aiOpen}
        bpm={studio.project.bpm}
        onClose={() => setAiOpen(false)}
        onAddToTrack={studio.addGeneratedClip}
        decode={(data) => studio.engine.decodeAudio(data)}
      />
    </div>
  )
}
