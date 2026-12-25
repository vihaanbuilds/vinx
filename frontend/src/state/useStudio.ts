import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StudioEngine } from '../audio/engine.ts'
import { computeWaveform, downloadBlob } from '../audio/wav.ts'
import { generateIntoProject } from '../generator/generate.ts'
import {
  addInstrumentTrack,
  createDefaultProject,
  createStemTrack,
  emptyDrumSteps,
  emptyMelodicSteps,
  resizeTrackSteps,
  VOICE_LABELS,
} from '../music/defaults.ts'
import { snapToScale } from '../music/scales.ts'
import type { DrumId, GenerateOptions, MixerState, Project, StemClipMeta, SynthVoice, Track } from '../types.ts'
import {
  base64ToBlob,
  blobToBase64,
  deleteStemBlob,
  exportProjectJson,
  loadProjectLocal,
  loadStemBlob,
  parseProjectJson,
  saveProjectLocal,
  saveStemBlob,
} from './storage.ts'

export function useStudio() {
  const [project, setProject] = useState<Project>(() => {
    const saved = loadProjectLocal()
    if (saved) return saved
    return generateIntoProject(createDefaultProject(), {
      genre: 'synthwave',
      target: 'full',
      energy: 0.62,
      keepBpm: false,
    })
  })
  const [selectedTrackId, setSelectedTrackId] = useState('lead')
  const [octave, setOctave] = useState(4)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [status, setStatus] = useState('Ready')
  const [engine] = useState(() => new StudioEngine(project))
  const projectRef = useRef(project)
  const recordingRef = useRef(recording)
  const selectedRef = useRef(selectedTrackId)

  useEffect(() => {
    projectRef.current = project
    engine.setProject(project)
    saveProjectLocal(project)
  }, [engine, project])

  useEffect(() => {
    recordingRef.current = recording
  }, [recording])

  useEffect(() => {
    selectedRef.current = selectedTrackId
  }, [selectedTrackId])

  useEffect(() => {
    let frame = 0
    const tick = () => {
      setPlaying(engine.isPlaying())
      setCurrentStep(engine.getCurrentStep())
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [engine])

  useEffect(() => {
    void restoreStems(project, engine)
    // Restore once on mount from the initial project.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const updateProject = useCallback((updater: (current: Project) => Project) => {
    setProject((current) => updater(current))
  }, [])

  const patchTrack = useCallback((trackId: string, patch: Partial<Track> | ((track: Track) => Track)) => {
    updateProject((current) => ({
      ...current,
      tracks: current.tracks.map((track) => {
        if (track.id !== trackId) return track
        return typeof patch === 'function' ? patch(track) : { ...track, ...patch }
      }),
    }))
  }, [updateProject])

  const setMixer = useCallback((trackId: string, patch: Partial<MixerState>) => {
    patchTrack(trackId, (track) => ({ ...track, mixer: { ...track.mixer, ...patch } }))
  }, [patchTrack])

  const togglePlay = useCallback(async () => {
    await engine.toggle()
    setPlaying(engine.isPlaying())
  }, [engine])

  const stop = useCallback(() => {
    engine.stop()
    setPlaying(false)
    setCurrentStep(0)
  }, [engine])

  const toggleRecord = useCallback(() => {
    setRecording((value) => {
      const next = !value
      engine.setRecording(next)
      return next
    })
  }, [engine])

  const toggleDrumStep = useCallback((trackId: string, step: number) => {
    patchTrack(trackId, (track) => {
      const steps = track.drumSteps ? [...track.drumSteps] : emptyDrumSteps(projectRef.current.steps)
      const current = steps[step] ?? { on: false, velocity: 0.9 }
      steps[step] = { ...current, on: !current.on, velocity: current.velocity || 0.9 }
      return { ...track, drumSteps: steps }
    })
  }, [patchTrack])

  const toggleMelodicNote = useCallback((trackId: string, step: number, midi: number) => {
    patchTrack(trackId, (track) => {
      const steps = track.melodicSteps ? track.melodicSteps.map((item) => ({ ...item, notes: [...item.notes] })) : emptyMelodicSteps(projectRef.current.steps)
      const current = steps[step] ?? { notes: [], velocity: 0.85 }
      const exists = current.notes.includes(midi)
      if (track.role === 'chords') {
        current.notes = exists ? current.notes.filter((note) => note !== midi) : [...current.notes, midi].sort((a, b) => a - b)
      } else {
        current.notes = exists ? [] : [midi]
      }
      steps[step] = current
      return { ...track, melodicSteps: steps }
    })
  }, [patchTrack])

  const writeRecordedDrum = useCallback((drumId: DrumId) => {
    if (!recordingRef.current || !engine.isPlaying()) return
    const step = engine.getCurrentStep()
    const track = projectRef.current.tracks.find((item) => item.drumId === drumId)
    if (!track) return
    patchTrack(track.id, (current) => {
      const steps = current.drumSteps ? [...current.drumSteps] : emptyDrumSteps(projectRef.current.steps)
      steps[step] = { on: true, velocity: 0.92 }
      return { ...current, drumSteps: steps }
    })
  }, [engine, patchTrack])

  const writeRecordedNote = useCallback((midi: number) => {
    if (!recordingRef.current || !engine.isPlaying()) return
    const track = projectRef.current.tracks.find((item) => item.id === selectedRef.current)
    if (!track || track.kind !== 'melodic') return
    const step = engine.getCurrentStep()
    const snapped = snapToScale(midi, projectRef.current.key, projectRef.current.scale)
    patchTrack(track.id, (current) => {
      const steps = current.melodicSteps
        ? current.melodicSteps.map((item) => ({ ...item, notes: [...item.notes] }))
        : emptyMelodicSteps(projectRef.current.steps)
      const event = steps[step] ?? { notes: [], velocity: 0.85 }
      if (current.role === 'chords') {
        if (!event.notes.includes(snapped)) event.notes = [...event.notes, snapped]
      } else {
        event.notes = [snapped]
      }
      steps[step] = event
      return { ...current, melodicSteps: steps }
    })
  }, [engine, patchTrack])

  const playDrumPad = useCallback(async (drumId: DrumId) => {
    await engine.playLiveDrum(drumId)
    writeRecordedDrum(drumId)
  }, [engine, writeRecordedDrum])

  const playNote = useCallback(async (midi: number) => {
    const track = projectRef.current.tracks.find((item) => item.id === selectedRef.current)
    const targetId = track?.kind === 'melodic' ? track.id : 'lead'
    await engine.playLiveNote(targetId, midi)
    writeRecordedNote(midi)
  }, [engine, writeRecordedNote])

  const clearTrack = useCallback(async (trackId: string) => {
    const track = projectRef.current.tracks.find((item) => item.id === trackId)
    if (!track) return
    if (track.kind === 'drum') {
      patchTrack(trackId, { drumSteps: emptyDrumSteps(projectRef.current.steps) })
    } else if (track.kind === 'melodic') {
      patchTrack(trackId, { melodicSteps: emptyMelodicSteps(projectRef.current.steps) })
    } else if (track.stem) {
      engine.clearStemBuffer(track.stem.id)
      await deleteStemBlob(track.stem.id)
      patchTrack(trackId, { stem: null })
    }
  }, [engine, patchTrack])

  const setSteps = useCallback((steps: 16 | 32) => {
    updateProject((current) => ({
      ...current,
      steps,
      tracks: current.tracks.map((track) => resizeTrackSteps(track, steps)),
    }))
  }, [updateProject])

  const generate = useCallback((options: GenerateOptions) => {
    setProject((current) => generateIntoProject(current, options))
    setStatus(options.target === 'full' ? `Generated ${options.genre} session` : `Remixed ${options.target}`)
  }, [])

  const setVoice = useCallback((trackId: string, voice: SynthVoice) => {
    patchTrack(trackId, (track) => ({ ...track, voice, name: track.custom ? VOICE_LABELS[voice] : track.name }))
  }, [patchTrack])

  const addInstrument = useCallback((voice: SynthVoice) => {
    const id = `inst-${Date.now()}`
    updateProject((current) => addInstrumentTrack(current, id, voice))
    setSelectedTrackId(id)
    setStatus(`Added ${VOICE_LABELS[voice]}`)
  }, [updateProject])

  const removeInstrument = useCallback((trackId: string) => {
    updateProject((current) => ({
      ...current,
      tracks: current.tracks.filter((track) => track.id !== trackId || !track.custom),
    }))
    setSelectedTrackId((selected) => (selected === trackId ? 'lead' : selected))
  }, [updateProject])

  const assignStem = useCallback(async (trackId: string, blob: Blob, name: string, prompt?: string) => {
    const buffer = await engine.decodeAudio(await blob.arrayBuffer())
    const id = `${trackId}-${Date.now()}`
    const meta: StemClipMeta = {
      id,
      name,
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      waveform: computeWaveform(buffer),
      prompt,
    }
    engine.setStemBuffer(id, buffer)
    await saveStemBlob(id, blob)
    patchTrack(trackId, { stem: meta, name: name.slice(0, 22) })
    setSelectedTrackId(trackId)
    setStatus(`Loaded ${name}`)
  }, [engine, patchTrack])

  const addGeneratedClip = useCallback(async (blob: Blob, name: string, prompt?: string) => {
    const empty = projectRef.current.tracks.find((track) => track.kind === 'stem' && !track.stem)
    let trackId = empty?.id
    if (!trackId) {
      const index = projectRef.current.tracks.filter((track) => track.kind === 'stem').length + 1
      const created = createStemTrack(index)
      trackId = created.id
      updateProject((current) => ({ ...current, tracks: [...current.tracks, created] }))
    }
    await assignStem(trackId, blob, name, prompt)
  }, [assignStem, updateProject])

  const exportWav = useCallback(async () => {
    setStatus('Rendering mix…')
    const blob = await engine.exportWav(4)
    downloadBlob(blob, `${slug(projectRef.current.name)}.wav`)
    setStatus('Exported WAV')
  }, [engine])

  const exportJson = useCallback(async () => {
    const stems: Record<string, string> = {}
    for (const track of projectRef.current.tracks) {
      if (!track.stem) continue
      const blob = await loadStemBlob(track.stem.id)
      if (blob) stems[track.stem.id] = await blobToBase64(blob)
    }
    const json = exportProjectJson(projectRef.current, stems)
    downloadBlob(new Blob([json], { type: 'application/json' }), `${slug(projectRef.current.name)}.json`)
    setStatus('Exported project JSON')
  }, [])

  const importJson = useCallback(async (file: File) => {
    const parsed = parseProjectJson(await file.text())
    for (const [id, base64] of Object.entries(parsed.stems)) {
      const blob = base64ToBlob(base64)
      await saveStemBlob(id, blob)
      const buffer = await engine.decodeAudio(await blob.arrayBuffer())
      engine.setStemBuffer(id, buffer)
    }
    setProject(parsed.project)
    setStatus('Imported project')
  }, [engine])

  const newProject = useCallback(() => {
    engine.stop()
    setProject(createDefaultProject())
    setPlaying(false)
    setStatus('New session')
  }, [engine])

  const selectedTrack = useMemo(
    () => project.tracks.find((track) => track.id === selectedTrackId) ?? project.tracks[0],
    [project.tracks, selectedTrackId],
  )

  return {
    project,
    setProject,
    updateProject,
    selectedTrackId,
    setSelectedTrackId,
    selectedTrack,
    octave,
    setOctave,
    playing,
    recording,
    currentStep,
    status,
    setStatus,
    engine,
    togglePlay,
    stop,
    toggleRecord,
    toggleDrumStep,
    toggleMelodicNote,
    playDrumPad,
    playNote,
    setMixer,
    clearTrack,
    setSteps,
    generate,
    setVoice,
    addInstrument,
    removeInstrument,
    assignStem,
    addGeneratedClip,
    exportWav,
    exportJson,
    importJson,
    newProject,
  }
}

async function restoreStems(project: Project, engine: StudioEngine): Promise<void> {
  for (const track of project.tracks) {
    if (!track.stem) continue
    const blob = await loadStemBlob(track.stem.id)
    if (!blob) continue
    try {
      const buffer = await engine.decodeAudio(await blob.arrayBuffer())
      engine.setStemBuffer(track.stem.id, buffer)
    } catch {
      // Ignore undecodable clips and keep the rest of the session.
    }
  }
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trax-session'
}
